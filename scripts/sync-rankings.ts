import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import {
  CategoryEnum,
  PlatformEnum,
  RejectedCatalogSchema,
  SoftwareCatalogSchema,
  SoftwareItemSchema,
  type NicheDiscoverySource,
  type SoftwareCatalog,
  type SoftwareItem,
  type SoftwareTier,
} from "../src/lib/schema";
import { NICHE_GRADUATION_STARS } from "../src/lib/constants";
import { computeGemScore } from "../src/lib/utils";

const CATALOG_PATH = path.join(process.cwd(), "data", "software.json");
const REJECTED_PATH = path.join(process.cwd(), "data", "rejected.json");
const PR_SUMMARY_PATH = path.join(process.cwd(), "pr-summary.md");

const GITHUB_TOKEN = process.env.GITHUB_TOKEN || "";
const LLM_API_KEY = process.env.LLM_API_KEY || "";
const LLM_BASE_URL = (
  process.env.LLM_BASE_URL || "https://api.openai.com/v1"
).replace(/\/+$/, "");
const LLM_MODEL = process.env.LLM_MODEL || "gpt-4o-mini";
const IS_GEMINI_ENDPOINT = LLM_BASE_URL.includes(
  "generativelanguage.googleapis.com"
);
const LLM_MIN_INTERVAL_MS = Number(
  process.env.LLM_MIN_INTERVAL_MS || (IS_GEMINI_ENDPOINT ? "13500" : "1500")
);
const RAW_FALLBACK_MODELS =
  process.env.LLM_FALLBACK_MODEL ||
  (IS_GEMINI_ENDPOINT
    ? "gemini-3.8-flash,gemini-3.5-flash-lite,gemini-4-hydrogen"
    : "");
const MODEL_CHAIN = Array.from(
  new Set(
    [
      LLM_MODEL,
      ...RAW_FALLBACK_MODELS.split(",")
        .map((m) => m.trim())
        .filter(Boolean),
    ].filter(Boolean)
  )
);
const MAX_NEW_CANDIDATES = Number(process.env.MAX_NEW_CANDIDATES || "5");
const MAX_NICHE_CANDIDATES = Number(process.env.MAX_NICHE_CANDIDATES || "3");

const NICHE_TOPICS = [
  "desktop-app",
  "cli",
  "self-hosted",
  "utility",
  "productivity",
  "macos",
  "windows",
];

const RETRYABLE_HTTP_STATUS = new Set([429, 500, 502, 503, 504]);
const lastRequestAtByModel = new Map<string, number>();
const exhaustedModels = new Set<string>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isObviouslyNonApp(repo: string, description: string): boolean {
  const haystack = `${repo} ${description}`.toLowerCase();
  const nonAppPatterns = [
    /\bawesome[-_\s]/,
    /\broadmap\b/,
    /\bcheatsheet\b/,
    /\binterview\b/,
    /\btutorials?\b/,
    /\bstudy[-_\s]plan\b/,
    /\bsystem[-_\s]design\b/,
    /\bpublic[-_\s]apis\b/,
    /\bfree[-_\s]programming[-_\s]books\b/,
  ];
  return nonAppPatterns.some((re) => re.test(haystack));
}

interface TrendingEntry {
  repo: string;
  rank: number;
  periodStars: number;
  description: string;
  language: string;
  totalStars: number;
}

interface NicheCandidate {
  repo: string;
  description: string;
  discoverySource: NicheDiscoverySource;
  hnPoints?: number;
  hnUrl?: string;
  starsHint?: number;
}

interface GitHubRepoMeta {
  stargazers_count: number;
  forks_count: number;
  pushed_at: string;
  created_at: string;
  archived?: boolean;
  fork?: boolean;
  homepage?: string | null;
  language?: string | null;
  license?: { spdx_id?: string | null; name?: string | null } | null;
  description?: string | null;
  owner?: { avatar_url?: string };
}

function githubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "open-source-top-sync-bot/1.0",
  };
  if (GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${GITHUB_TOKEN}`;
  }
  return headers;
}

function parseCompactInteger(text: string): number {
  const cleaned = text.replace(/,/g, "").trim();
  const match = cleaned.match(/[\d.]+/);
  if (!match) return 0;
  return Math.round(Number(match[0])) || 0;
}

/**
 * 抓取 GitHub Trending 页面（daily / weekly / monthly）
 */
async function fetchGitHubTrending(
  since: "daily" | "weekly" | "monthly"
): Promise<TrendingEntry[]> {
  const url = `https://github.com/trending?since=${since}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; OpenSourceTopBot/1.0; +https://github.com)",
      Accept: "text/html",
    },
  });

  if (!res.ok) {
    throw new Error(`抓取 GitHub Trending (${since}) 失败: HTTP ${res.status}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const results: TrendingEntry[] = [];

  $("article.Box-row").each((index, el) => {
    const repoHref = $(el).find("h2 a").attr("href")?.trim();
    if (!repoHref) return;
    const repo = repoHref.replace(/^\/+/, "").replace(/\/+$/, "");
    if (!repo.includes("/")) return;

    const description = $(el).find("p").text().trim();
    const language =
      $(el).find('[itemprop="programmingLanguage"]').text().trim() || "Unknown";

    const totalStarsText = $(el)
      .find(`a[href="/${repo}/stargazers"]`)
      .first()
      .text();
    const totalStars = parseCompactInteger(totalStarsText);

    const deltaText = $(el).find("span.float-sm-right").text();
    const periodStars = parseCompactInteger(deltaText);

    results.push({
      repo,
      rank: index + 1,
      periodStars,
      description,
      language,
      totalStars,
    });
  });

  return results;
}

/**
 * 抓取 Hacker News Show HN 中近期带 GitHub 仓库链接的新品
 */
async function fetchShowHnNicheCandidates(): Promise<NicheCandidate[]> {
  const url =
    "https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&query=github.com&hitsPerPage=30";
  const res = await fetch(url, {
    headers: { "User-Agent": "open-source-top-sync-bot/1.0" },
  });
  if (!res.ok) {
    console.warn(`抓取 Show HN 失败: HTTP ${res.status}`);
    return [];
  }

  const data = (await res.json()) as {
    hits?: Array<{
      objectID?: string;
      title?: string;
      url?: string;
      points?: number;
    }>;
  };

  const results: NicheCandidate[] = [];
  const seen = new Set<string>();
  const repoRegex = /^https?:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)(?:\/|$)/i;
  const blockedOwners = new Set(["sponsors", "orgs", "topics", "explore", "trending", "features", "marketplace"]);

  for (const hit of data.hits || []) {
    if (!hit.url) continue;
    const m = hit.url.match(repoRegex);
    if (!m) continue;
    const repo = m[1].replace(/\.git$/i, "");
    const owner = repo.split("/")[0].toLowerCase();
    if (blockedOwners.has(owner)) continue;

    const key = repo.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    results.push({
      repo,
      description: (hit.title || "").replace(/^Show HN:\s*/i, "").trim(),
      discoverySource: "show-hn",
      hnPoints: hit.points ?? 0,
      hnUrl: hit.objectID
        ? `https://news.ycombinator.com/item?id=${hit.objectID}`
        : undefined,
    });
  }

  return results;
}

/**
 * 通过 GitHub Search API 按日期轮换 Topic 挖掘 100~4500 星近期高活跃小众应用
 */
async function fetchGitHubSearchNicheCandidates(): Promise<NicheCandidate[]> {
  const topicIndex = new Date().getUTCDate() % NICHE_TOPICS.length;
  const topic = NICHE_TOPICS[topicIndex];
  const sinceDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const query = `stars:100..4500 pushed:>${sinceDate} topic:${topic} archived:false fork:false`;
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(
    query
  )}&sort=updated&order=desc&per_page=20`;

  const res = await fetch(url, { headers: githubHeaders() });
  if (!res.ok) {
    console.warn(`GitHub Search 小众挖掘 (${topic}) 失败: HTTP ${res.status}`);
    return [];
  }

  const data = (await res.json()) as {
    items?: Array<{
      full_name: string;
      description?: string | null;
      stargazers_count: number;
    }>;
  };

  console.log(
    `GitHub Search 今日轮换主题 [${topic}]，发现 ${data.items?.length ?? 0} 个低星活跃候选`
  );

  return (data.items || []).map((item) => ({
    repo: item.full_name,
    description: item.description || "",
    discoverySource: "github-search",
    starsHint: item.stargazers_count,
  }));
}

/**
 * 获取仓库 GitHub REST API 基础元数据
 */
async function fetchRepoMeta(repo: string): Promise<GitHubRepoMeta | null> {
  const res = await fetch(`https://api.github.com/repos/${repo}`, {
    headers: githubHeaders(),
  });
  if (!res.ok) {
    console.warn(`获取仓库 ${repo} 元数据失败: HTTP ${res.status}`);
    return null;
  }
  return (await res.json()) as GitHubRepoMeta;
}

/**
 * 获取最新 Release 版本号
 */
async function fetchLatestReleaseTag(repo: string): Promise<string | null> {
  const res = await fetch(
    `https://api.github.com/repos/${repo}/releases/latest`,
    { headers: githubHeaders() }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as { tag_name?: string };
  return data.tag_name || null;
}

/**
 * 获取仓库 README 文本摘要（截取前 4000 字）
 */
async function fetchRepoReadme(repo: string): Promise<string> {
  const res = await fetch(`https://api.github.com/repos/${repo}/readme`, {
    headers: {
      ...githubHeaders(),
      Accept: "application/vnd.github.raw+json",
    },
  });
  if (!res.ok) return "";
  const text = await res.text();
  return text.slice(0, 4000);
}

/**
 * 计算年度综合热度分（近一年创建的项目享受额外新锐系数加成）
 */
function computeYearlyScore(
  stars: number,
  monthlyStars: number,
  createdAt: string,
  pushedAt: string
): number {
  const now = Date.now();
  const createdMs = new Date(createdAt).getTime();
  const pushedMs = new Date(pushedAt).getTime();

  const ageDays = Math.max(1, (now - createdMs) / (1000 * 60 * 60 * 24));
  const inactiveDays = Math.max(0, (now - pushedMs) / (1000 * 60 * 60 * 24));

  const recencyBoost = ageDays <= 365 ? 1.45 : ageDays <= 730 ? 1.15 : 1.0;
  const activityDecay = inactiveDays <= 30 ? 1.0 : inactiveDays <= 90 ? 0.85 : 0.65;

  const baseScore =
    Math.log10(Math.max(stars, 10)) * 1200 + monthlyStars * 0.45;
  return Math.round(baseScore * recencyBoost * activityDecay);
}

interface LLMEnrichmentResult {
  isEndUserApp: boolean;
  utilityScore?: number;
  reason?: string;
  name?: string;
  tagline?: string;
  description?: string;
  solves?: string[];
  category?: string;
  tags?: string[];
  platforms?: string[];
  alternativeTo?: string[];
  docsUrl?: string;
  downloadUrl?: string;
}

/**
 * 按模型维度限速，确保同一模型的连续请求严格低于 RPM 上限（如 Gemini 5 RPM）
 */
async function waitForModelRateLimit(model: string): Promise<void> {
  const lastAt = lastRequestAtByModel.get(model) ?? 0;
  const elapsed = Date.now() - lastAt;
  if (elapsed < LLM_MIN_INTERVAL_MS) {
    const waitMs = LLM_MIN_INTERVAL_MS - elapsed;
    await sleep(waitMs);
  }
  lastRequestAtByModel.set(model, Date.now());
}

/**
 * 向 OpenAI 兼容接口发送单模型请求，遇到 429/503 等临时错误按限速策略退避重试
 */
async function callChatCompletionWithRetry(
  repo: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  maxAttempts = 2
): Promise<{
  content: string | null;
  retryableFailure: boolean;
  rateLimited: boolean;
}> {
  let sawRateLimit = false;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await waitForModelRateLimit(model);

    try {
      const res = await fetch(`${LLM_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${LLM_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        return {
          content: data.choices?.[0]?.message?.content ?? null,
          retryableFailure: false,
          rateLimited: false,
        };
      }

      const errText = await res.text();
      const isRetryable = RETRYABLE_HTTP_STATUS.has(res.status);
      if (res.status === 429) sawRateLimit = true;

      console.warn(
        `LLM 请求失败 (${repo}, 模型=${model}, 第 ${attempt}/${maxAttempts} 次): HTTP ${res.status} - ${errText}`
      );

      if (!isRetryable) {
        return {
          content: null,
          retryableFailure: res.status === 404,
          rateLimited: false,
        };
      }

      if (attempt < maxAttempts) {
        // 429 至少等待 15 秒跨过 RPM 窗口；503 等临时拥堵等待 5 秒
        const baseDelay = res.status === 429 ? 15000 : 5000;
        await sleep(baseDelay + Math.floor(Math.random() * 1500));
      }
    } catch (err) {
      console.warn(
        `LLM 网络异常 (${repo}, 模型=${model}, 第 ${attempt}/${maxAttempts} 次):`,
        err
      );
      if (attempt < maxAttempts) {
        await sleep(4000);
      }
    }
  }

  return { content: null, retryableFailure: true, rateLimited: sawRateLimit };
}

/**
 * 调用通用 OpenAI 兼容接口进行项目过滤与结构化中文提炼（按模型独立限速 + 多模型降级链）
 */
async function enrichWithLLM(
  repo: string,
  meta: GitHubRepoMeta,
  readme: string,
  mode: SoftwareTier = "top"
): Promise<LLMEnrichmentResult | null> {
  if (!LLM_API_KEY) return null;

  const nicheExtraPrompt =
    mode === "niche"
      ? `
本次正在为「小众宝藏榜（Hidden Gems）」筛选垂直小而美实用工具：
- 重点考察它是否能精准解决某个细分/长尾痛点、开箱即用且不臃肿（拒绝空壳 Demo、半成品或单纯配置脚本）。
- 请额外输出 "utilityScore": 0~100 的整数，评估它的垂直痛点解决价值与可用性（65分以上才值得推荐，85分以上为极高价值神器）。`
      : "";

  const systemPrompt = `你是“开源软件 TOP 榜（面向泛技术用户与效率追求者的开源应用发现平台）”的资深编辑。
请根据提供的 GitHub 仓库信息和 README 内容，判断该项目是否为“终端用户或效率追求者可以直接安装、部署或使用的开源软件”（如桌面应用、CLI 实用工具、Docker 自托管服务、浏览器/编辑器独立应用）。
请严格过滤并拒绝以下项目（返回 isEndUserApp: false）：
1. 纯底层开发库、SDK、UI 组件库、编程框架（如 React 组件库、Python 机器学习框架、Rust crate）；
2. 纯文档集合、Awesome 列表、面试题库、教程电子书、配置 dotfiles；
3. 模型权重仓库、学术论文复现代码（非开箱即用客户端）。${nicheExtraPrompt}

如果是符合条件的应用软件，请输出严格符合以下 JSON 结构的简体中文内容：
{
  "isEndUserApp": true,
  "utilityScore": 88,
  "name": "软件常用中文名或英文名",
  "tagline": "一句话亮点简介，不超过50字，直接说明能做什么",
  "description": "2段清晰易懂的中文功能介绍（段落间用两个换行符分隔）",
  "solves": ["解决用户痛点1", "解决用户痛点2", "解决用户痛点3"],
  "category": "必须是以下枚举之一: productivity | ai | dev-tools | media | design | system | self-hosted | security | network",
  "tags": ["标签1", "标签2", "标签3"],
  "platforms": ["从以下值中选择: Windows, macOS, Linux, Web, Docker, CLI, Android, iOS"],
  "alternativeTo": ["可平替的知名商业软件名，没有可为空数组"],
  "docsUrl": "官方文档或 README 链接（合法 URL）",
  "downloadUrl": "官方下载页或 GitHub Releases 链接（合法 URL）"
}`;

  const userPrompt = `仓库名: ${repo}
Stars: ${meta.stargazers_count}
主要语言: ${meta.language || "Unknown"}
官网: ${meta.homepage || "无"}
原始简介: ${meta.description || "无"}

README 摘要:
${readme || "无 README 内容"}`;

  let finalContent: string | null = null;

  for (const model of MODEL_CHAIN) {
    if (exhaustedModels.has(model)) continue;

    const result = await callChatCompletionWithRetry(
      repo,
      model,
      systemPrompt,
      userPrompt,
      2
    );

    if (result.content) {
      finalContent = result.content;
      break;
    }

    if (result.rateLimited) {
      console.warn(
        `模型 (${model}) 连续触发限流/日配额耗尽，本轮后续候选将自动跳过该模型并切换备用模型。`
      );
      exhaustedModels.add(model);
    } else if (!result.retryableFailure) {
      break;
    }
  }

  if (!finalContent) return null;

  try {
    return JSON.parse(finalContent) as LLMEnrichmentResult;
  } catch {
    console.warn(`LLM 返回非合法 JSON (${repo})`);
    return null;
  }
}

function buildSlug(repo: string, existingIds: Set<string>): string {
  const repoName = repo.split("/")[1] || repo;
  let base = repoName
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!base) base = "app";
  if (!existingIds.has(base)) return base;

  const ownerSlug = repo
    .replace("/", "-")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-");
  return ownerSlug;
}

/**
 * 统一构造并通过 Zod 校验新软件条目（供 TOP 榜与小众榜候选共用）
 */
async function buildSoftwareItemFromAI(params: {
  repo: string;
  tier: SoftwareTier;
  meta: GitHubRepoMeta;
  aiRes: LLMEnrichmentResult;
  fallbackDesc: string;
  existingIds: Set<string>;
  daily?: TrendingEntry;
  weekly?: TrendingEntry;
  monthly?: TrendingEntry;
  nicheInfo?: {
    discoverySource: NicheDiscoverySource;
    hnPoints?: number;
    hnUrl?: string;
  };
}): Promise<SoftwareItem | null> {
  const {
    repo,
    tier,
    meta,
    aiRes,
    fallbackDesc,
    existingIds,
    daily,
    weekly,
    monthly,
    nicheInfo,
  } = params;

  const categoryParse = CategoryEnum.safeParse(aiRes.category);
  if (!categoryParse.success) return null;

  const validPlatforms = (aiRes.platforms || []).filter(
    (p) => PlatformEnum.safeParse(p).success
  );
  if (validPlatforms.length === 0) return null;

  const owner = repo.split("/")[0];
  const latestTag = (await fetchLatestReleaseTag(repo)) || "latest";
  const slug = buildSlug(repo, existingIds);
  const updatedAt = meta.pushed_at.slice(0, 10);
  const createdAt = meta.created_at.slice(0, 10);

  const dailyStars = daily?.periodStars ?? 0;
  const weeklyStars = Math.max(weekly?.periodStars ?? 0, dailyStars);
  const monthlyStars = Math.max(
    monthly?.periodStars ?? 0,
    weeklyStars,
    dailyStars
  );

  const utilityScore = Math.max(
    65,
    Math.min(100, Math.round(aiRes.utilityScore ?? 82))
  );

  const rawItem = {
    id: slug,
    name: aiRes.name || repo.split("/")[1],
    repo,
    tier,
    tagline: aiRes.tagline || meta.description || fallbackDesc,
    description: aiRes.description || meta.description || fallbackDesc,
    solves: aiRes.solves?.slice(0, 5) || [],
    category: categoryParse.data,
    tags: (aiRes.tags || [meta.language || "开源"]).slice(0, 6),
    platforms: validPlatforms,
    alternativeTo: aiRes.alternativeTo || [],
    urls: {
      repo: `https://github.com/${repo}`,
      download: aiRes.downloadUrl || `https://github.com/${repo}/releases`,
      docs: aiRes.docsUrl || `https://github.com/${repo}#readme`,
      homepage:
        meta.homepage && meta.homepage.startsWith("http")
          ? meta.homepage
          : undefined,
    },
    logo: `https://github.com/${owner}.png?size=128`,
    previewImage: `https://opengraph.githubassets.com/1/${repo}`,
    license:
      meta.license?.spdx_id && meta.license.spdx_id !== "NOASSERTION"
        ? meta.license.spdx_id
        : "Open Source",
    language: meta.language || "Unknown",
    latestVersion: latestTag,
    stars: meta.stargazers_count,
    forks: meta.forks_count,
    updatedAt,
    createdAt,
    trending: {
      dailyStars,
      weeklyStars,
      monthlyStars,
      yearlyScore: computeYearlyScore(
        meta.stargazers_count,
        monthlyStars,
        createdAt,
        updatedAt
      ),
      dailyRank: daily?.rank ?? null,
      weeklyRank: weekly?.rank ?? null,
      monthlyRank: monthly?.rank ?? null,
    },
    niche:
      tier === "niche" && nicheInfo
        ? {
            utilityScore,
            discoverySource: nicheInfo.discoverySource,
            hnPoints: nicheInfo.hnPoints,
            hnUrl: nicheInfo.hnUrl,
            gemScore: computeGemScore({
              utilityScore,
              stars: meta.stargazers_count,
              updatedAt,
              hnPoints: nicheInfo.hnPoints,
              dailyStars,
            }),
          }
        : undefined,
  };

  const validated = SoftwareItemSchema.safeParse(rawItem);
  if (!validated.success) {
    console.warn(`候选软件校验未通过 (${repo}):`, validated.error.issues);
    return null;
  }
  return validated.data;
}

async function main() {
  const raw = fs.readFileSync(CATALOG_PATH, "utf-8");
  const catalog: SoftwareCatalog = SoftwareCatalogSchema.parse(JSON.parse(raw));

  console.log("1. 正在抓取 GitHub Trending (daily / weekly / monthly)...");
  const [dailyList, weeklyList, monthlyList] = await Promise.all([
    fetchGitHubTrending("daily").catch((err) => {
      console.warn(err.message);
      return [] as TrendingEntry[];
    }),
    fetchGitHubTrending("weekly").catch((err) => {
      console.warn(err.message);
      return [] as TrendingEntry[];
    }),
    fetchGitHubTrending("monthly").catch((err) => {
      console.warn(err.message);
      return [] as TrendingEntry[];
    }),
  ]);

  const dailyMap = new Map(dailyList.map((e) => [e.repo.toLowerCase(), e]));
  const weeklyMap = new Map(weeklyList.map((e) => [e.repo.toLowerCase(), e]));
  const monthlyMap = new Map(monthlyList.map((e) => [e.repo.toLowerCase(), e]));

  console.log(
    `抓取结果: 日榜 ${dailyList.length} 条, 周榜 ${weeklyList.length} 条, 月榜 ${monthlyList.length} 条`
  );

  console.log("2. 正在刷新已收录软件的 GitHub 元数据、榜单映射与小众毕业检测...");
  let updatedCount = 0;
  const graduatedItems: SoftwareItem[] = [];
  const hoursSinceLastSync =
    (Date.now() - new Date(catalog.meta.lastSyncedAt).getTime()) /
    (1000 * 60 * 60);
  const todayStr = new Date().toISOString().slice(0, 10);

  for (const item of catalog.items) {
    const key = item.repo.toLowerCase();
    const prevStars = item.stars;
    const meta = await fetchRepoMeta(item.repo);

    if (meta) {
      item.stars = meta.stargazers_count;
      item.forks = meta.forks_count;
      item.updatedAt = meta.pushed_at.slice(0, 10);
      item.createdAt = meta.created_at.slice(0, 10);
      if (meta.language) item.language = meta.language;
      if (meta.license?.spdx_id && meta.license.spdx_id !== "NOASSERTION") {
        item.license = meta.license.spdx_id;
      }
      const tag = await fetchLatestReleaseTag(item.repo);
      if (tag) item.latestVersion = tag;
      updatedCount++;
    }

    const d = dailyMap.get(key);
    const w = weeklyMap.get(key);
    const m = monthlyMap.get(key);

    item.trending.dailyRank = d ? d.rank : null;
    item.trending.weeklyRank = w ? w.rank : null;
    item.trending.monthlyRank = m ? m.rank : null;

    if (d) {
      item.trending.dailyStars = d.periodStars;
    } else if (hoursSinceLastSync >= 12) {
      item.trending.dailyStars =
        hoursSinceLastSync <= 48 && meta
          ? Math.max(0, meta.stargazers_count - prevStars)
          : 0;
    }

    if (w) {
      item.trending.weeklyStars = Math.max(
        w.periodStars,
        item.trending.dailyStars
      );
    } else if (hoursSinceLastSync >= 12) {
      item.trending.weeklyStars = item.trending.dailyStars;
    } else {
      item.trending.weeklyStars = Math.max(
        item.trending.weeklyStars,
        item.trending.dailyStars
      );
    }

    if (m) {
      item.trending.monthlyStars = Math.max(
        m.periodStars,
        item.trending.weeklyStars,
        item.trending.dailyStars
      );
    } else if (hoursSinceLastSync >= 12) {
      item.trending.monthlyStars = Math.max(
        item.trending.weeklyStars,
        item.trending.dailyStars
      );
    } else {
      item.trending.monthlyStars = Math.max(
        item.trending.monthlyStars,
        item.trending.weeklyStars,
        item.trending.dailyStars
      );
    }

    item.trending.yearlyScore = computeYearlyScore(
      item.stars,
      item.trending.monthlyStars,
      item.createdAt,
      item.updatedAt
    );

    // 小众宝藏榜自动毕业晋升机制：突破 5,000 Stars 或登上主流 GitHub Trending
    if (item.tier === "niche") {
      if (item.stars >= NICHE_GRADUATION_STARS || d || w || m) {
        item.tier = "top";
        item.niche = {
          utilityScore: item.niche?.utilityScore ?? 85,
          gemScore: item.niche?.gemScore ?? 85,
          discoverySource: item.niche?.discoverySource ?? "curated",
          hnPoints: item.niche?.hnPoints,
          hnUrl: item.niche?.hnUrl,
          graduatedFromNiche: true,
          graduatedAt: todayStr,
        };
        graduatedItems.push(item);
        console.log(
          `小众黑马毕业晋升 TOP 榜: ${item.name} (${item.stars} ★)`
        );
      } else if (item.niche) {
        item.niche.gemScore = computeGemScore({
          utilityScore: item.niche.utilityScore,
          stars: item.stars,
          updatedAt: item.updatedAt,
          hnPoints: item.niche.hnPoints,
          dailyStars: item.trending.dailyStars,
        });
      }
    }
  }

  // 3. 发现并 AI 提炼新候选软件（TOP 榜 + 小众宝藏榜），自动排除已入库与黑名单仓库
  const rejectedRepos = new Set<string>();
  if (fs.existsSync(REJECTED_PATH)) {
    const rejected = RejectedCatalogSchema.parse(
      JSON.parse(fs.readFileSync(REJECTED_PATH, "utf-8"))
    );
    for (const r of rejected.items) {
      rejectedRepos.add(r.repo.toLowerCase());
    }
  }
  const existingRepos = new Set<string>([
    ...catalog.items.map((item) => item.repo.toLowerCase()),
    ...rejectedRepos,
  ]);
  const existingIds = new Set(catalog.items.map((item) => item.id));
  const newlyAddedTop: SoftwareItem[] = [];
  const newlyAddedNiche: SoftwareItem[] = [];

  if (rejectedRepos.size > 0) {
    console.log(`已加载黑名单仓库 ${rejectedRepos.size} 个，抓榜时将自动跳过。`);
  }

  if (LLM_API_KEY) {
    console.log(
      `3. 检测到 LLM_API_KEY，启用模型队列 [${MODEL_CHAIN.join(" -> ")}]，最小请求间隔 ${LLM_MIN_INTERVAL_MS}ms...`
    );

    // 3A. TOP 榜候选（来自 GitHub Trending 日/周榜）
    const topCandidateMap = new Map<string, TrendingEntry>();
    for (const entry of [...dailyList, ...weeklyList]) {
      const key = entry.repo.toLowerCase();
      if (
        !existingRepos.has(key) &&
        !topCandidateMap.has(key) &&
        !isObviouslyNonApp(entry.repo, entry.description)
      ) {
        topCandidateMap.set(key, entry);
      }
    }

    const topCandidates = Array.from(topCandidateMap.values())
      .filter((c) => c.totalStars >= 500)
      .slice(0, MAX_NEW_CANDIDATES);

    for (const cand of topCandidates) {
      const meta = await fetchRepoMeta(cand.repo);
      if (!meta || meta.stargazers_count < 500 || meta.archived) continue;

      const readme = await fetchRepoReadme(cand.repo);
      const aiRes = await enrichWithLLM(cand.repo, meta, readme, "top");
      if (!aiRes || !aiRes.isEndUserApp) {
        console.log(`跳过非终端应用候选 (TOP): ${cand.repo}`);
        continue;
      }

      const key = cand.repo.toLowerCase();
      const item = await buildSoftwareItemFromAI({
        repo: cand.repo,
        tier: "top",
        meta,
        aiRes,
        fallbackDesc: cand.description,
        existingIds,
        daily: dailyMap.get(key),
        weekly: weeklyMap.get(key),
        monthly: monthlyMap.get(key),
      });

      if (item) {
        catalog.items.push(item);
        existingIds.add(item.id);
        existingRepos.add(key);
        newlyAddedTop.push(item);
        console.log(`已自动提炼新增 TOP 软件: ${item.name} (${cand.repo})`);
      }
    }

    // 3B. 小众宝藏榜双引擎挖掘（Show HN + GitHub Search 低星高活跃）
    if (MAX_NICHE_CANDIDATES > 0) {
      console.log("4. 正在运行小众宝藏榜双引擎挖掘 (Show HN + GitHub Search)...");
      const [hnCandidates, ghSearchCandidates] = await Promise.all([
        fetchShowHnNicheCandidates().catch(() => [] as NicheCandidate[]),
        fetchGitHubSearchNicheCandidates().catch(() => [] as NicheCandidate[]),
      ]);

      const nicheMap = new Map<string, NicheCandidate>();
      for (const nc of [...hnCandidates, ...ghSearchCandidates]) {
        const key = nc.repo.toLowerCase();
        if (
          !existingRepos.has(key) &&
          !dailyMap.has(key) &&
          !weeklyMap.has(key) &&
          !nicheMap.has(key) &&
          !isObviouslyNonApp(nc.repo, nc.description)
        ) {
          nicheMap.set(key, nc);
        }
      }

      const nichePool = Array.from(nicheMap.values()).slice(
        0,
        MAX_NICHE_CANDIDATES * 3
      );

      for (const cand of nichePool) {
        if (newlyAddedNiche.length >= MAX_NICHE_CANDIDATES) break;

        const meta = await fetchRepoMeta(cand.repo);
        if (
          !meta ||
          meta.archived ||
          meta.fork ||
          meta.stargazers_count < 100 ||
          meta.stargazers_count >= NICHE_GRADUATION_STARS
        ) {
          continue;
        }

        // 近 120 天内需有维护更新
        const inactiveDays =
          (Date.now() - new Date(meta.pushed_at).getTime()) /
          (1000 * 60 * 60 * 24);
        if (inactiveDays > 120) continue;

        const readme = await fetchRepoReadme(cand.repo);
        const aiRes = await enrichWithLLM(cand.repo, meta, readme, "niche");
        if (
          !aiRes ||
          !aiRes.isEndUserApp ||
          (aiRes.utilityScore !== undefined && aiRes.utilityScore < 65)
        ) {
          console.log(
            `跳过不符合小众高实用标准候选: ${cand.repo} (utility=${aiRes?.utilityScore ?? 0})`
          );
          continue;
        }

        const item = await buildSoftwareItemFromAI({
          repo: cand.repo,
          tier: "niche",
          meta,
          aiRes,
          fallbackDesc: cand.description,
          existingIds,
          nicheInfo: {
            discoverySource: cand.discoverySource,
            hnPoints: cand.hnPoints,
            hnUrl: cand.hnUrl,
          },
        });

        if (item) {
          catalog.items.push(item);
          existingIds.add(item.id);
          existingRepos.add(cand.repo.toLowerCase());
          newlyAddedNiche.push(item);
          console.log(
            `已自动提炼新增小众软件: ${item.name} (${cand.repo}, 宝藏分=${item.niche?.gemScore})`
          );
        }
      }
    }
  } else {
    console.log("3. 未配置 LLM_API_KEY，跳过新软件 AI 自动发现，仅同步现有软件榜单数据。");
  }

  // 更新 meta 信息并写回文件
  catalog.meta.lastSyncedAt = new Date().toISOString();
  catalog.meta.totalCount = catalog.items.length;

  SoftwareCatalogSchema.parse(catalog);
  fs.writeFileSync(
    CATALOG_PATH,
    `${JSON.stringify(catalog, null, 2)}\n`,
    "utf-8"
  );

  // 生成 PR 变更摘要文件，方便人工 Review
  const beijingTime = new Date(
    Date.parse(catalog.meta.lastSyncedAt) + 8 * 60 * 60 * 1000
  )
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
  const topCount = catalog.items.filter((i) => i.tier !== "niche").length;
  const nicheCount = catalog.items.filter((i) => i.tier === "niche").length;

  const summaryLines: string[] = [
    `## 开源软件 TOP 榜 & 小众宝藏榜每日同步报告`,
    ``,
    `- **同步时间**: ${beijingTime} (UTC+8)`,
    `- **刷新已收录软件**: ${updatedCount} 款`,
    `- **TOP 榜新增**: ${newlyAddedTop.length} 款 | **小众榜新增**: ${newlyAddedNiche.length} 款 | **黑马毕业晋升**: ${graduatedItems.length} 款`,
    `- **软件库总规模**: ${catalog.items.length} 款（TOP 榜 ${topCount} 款 / 小众榜 ${nicheCount} 款）`,
    ``,
  ];

  if (newlyAddedTop.length > 0) {
    summaryLines.push(`### TOP 榜新增候选审核清单`);
    summaryLines.push(``);
    summaryLines.push(
      `| ID | 软件名 | 仓库 | 分类 | Stars | 简介 | 平替商业软件 |`
    );
    summaryLines.push(`| --- | --- | --- | --- | --- | --- | --- |`);
    for (const item of newlyAddedTop) {
      summaryLines.push(
        `| \`${item.id}\` | **${item.name}** | [${item.repo}](${item.urls.repo}) | \`${item.category}\` | ${item.stars.toLocaleString()} | ${item.tagline.replace(/\|/g, "\\|")} | ${item.alternativeTo.join(", ") || "-"} |`
      );
    }
    summaryLines.push(``);
  }

  if (newlyAddedNiche.length > 0) {
    summaryLines.push(`### 小众宝藏榜新增候选审核清单`);
    summaryLines.push(``);
    summaryLines.push(
      `| ID | 软件名 | 仓库 | 发现来源 | Stars | 宝藏分 | 简介 |`
    );
    summaryLines.push(`| --- | --- | --- | --- | --- | --- | --- |`);
    for (const item of newlyAddedNiche) {
      summaryLines.push(
        `| \`${item.id}\` | **${item.name}** | [${item.repo}](${item.urls.repo}) | \`${item.niche?.discoverySource || "curated"}\` | ${item.stars.toLocaleString()} | **${item.niche?.gemScore ?? 80}** | ${item.tagline.replace(/\|/g, "\\|")} |`
      );
    }
    summaryLines.push(``);
  }

  const allNew = [...newlyAddedTop, ...newlyAddedNiche];
  if (allNew.length > 0) {
    const sampleIds = allNew
      .slice(0, 3)
      .map((i) => i.id)
      .join(", ");
    summaryLines.push(`> **PR 审核快捷删减指令（无需手改 JSON）**：`);
    summaryLines.push(
      `> - **只保留选中的（其余本次新增自动删掉并拉黑）**：在下方评论区回复 \`/keep ${sampleIds}\``
    );
    summaryLines.push(
      `> - **指定剔除某几款（其余保留）**：在下方评论区回复 \`/reject ${allNew[0].id}\``
    );
    summaryLines.push(``);
  }

  if (graduatedItems.length > 0) {
    summaryLines.push(`### 小众黑马毕业晋升至 TOP 榜名单`);
    summaryLines.push(``);
    summaryLines.push(`| 软件名 | 仓库 | 当前 Stars | 原宝藏分 |`);
    summaryLines.push(`| --- | --- | --- | --- |`);
    for (const item of graduatedItems) {
      summaryLines.push(
        `| **${item.name}** | [${item.repo}](${item.urls.repo}) | ${item.stars.toLocaleString()} | ${item.niche?.gemScore ?? "-"} |`
      );
    }
    summaryLines.push(``);
  }

  const top5Daily = catalog.items
    .filter((i) => i.tier !== "niche")
    .sort((a, b) => {
      if (b.trending.dailyStars !== a.trending.dailyStars) {
        return b.trending.dailyStars - a.trending.dailyStars;
      }
      const ra = a.trending.dailyRank ?? Number.MAX_SAFE_INTEGER;
      const rb = b.trending.dailyRank ?? Number.MAX_SAFE_INTEGER;
      if (ra !== rb) return ra - rb;
      return b.stars - a.stars;
    })
    .slice(0, 5);

  summaryLines.push(`### 今日 TOP 榜 Top 5 预览`);
  summaryLines.push(``);
  summaryLines.push(`| 排名 | 软件 | 仓库 | 累计 Stars | 日增 |`);
  summaryLines.push(`| --- | --- | --- | --- | --- |`);
  top5Daily.forEach((item, idx) => {
    summaryLines.push(
      `| #${idx + 1} | ${item.name} | ${item.repo} | ${item.stars.toLocaleString()} | +${item.trending.dailyStars} |`
    );
  });

  const top5Niche = catalog.items
    .filter((i) => i.tier === "niche")
    .sort((a, b) => (b.niche?.gemScore ?? 0) - (a.niche?.gemScore ?? 0))
    .slice(0, 5);

  if (top5Niche.length > 0) {
    summaryLines.push(``);
    summaryLines.push(`### 小众宝藏榜 Top 5 预览`);
    summaryLines.push(``);
    summaryLines.push(`| 排名 | 软件 | 仓库 | 累计 Stars | 宝藏分 |`);
    summaryLines.push(`| --- | --- | --- | --- | --- |`);
    top5Niche.forEach((item, idx) => {
      summaryLines.push(
        `| #${idx + 1} | ${item.name} | ${item.repo} | ${item.stars.toLocaleString()} | **${item.niche?.gemScore ?? 80}** |`
      );
    });
  }

  fs.writeFileSync(PR_SUMMARY_PATH, `${summaryLines.join("\n")}\n`, "utf-8");
  console.log(`同步完成！PR 摘要已生成: ${PR_SUMMARY_PATH}`);
}

main().catch((err) => {
  console.error("同步脚本执行出错:", err);
  process.exit(1);
});
