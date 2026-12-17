import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  RejectedCatalogSchema,
  SoftwareCatalogSchema,
  type RejectedCatalog,
  type SoftwareCatalog,
  type SoftwareItem,
} from "../src/lib/schema";

const CATALOG_PATH = path.join(process.cwd(), "data", "software.json");
const REJECTED_PATH = path.join(process.cwd(), "data", "rejected.json");
const MODERATE_REPORT_PATH = path.join(process.cwd(), "moderate-report.md");

interface CliOptions {
  action: "reject" | "keep" | "unblock";
  targets: string[];
  baseRef: string;
  reason: string;
  blacklist: boolean;
}

function parseTokens(rawValues: string[]): string[] {
  const tokens: string[] = [];
  for (const val of rawValues) {
    for (const part of val.split(/[\s,，;；]+/)) {
      const cleaned = part.trim().replace(/^`|`$/g, "");
      if (cleaned) tokens.push(cleaned.toLowerCase());
    }
  }
  return Array.from(new Set(tokens));
}

function parseArgs(argv: string[]): CliOptions {
  const [rawAction, ...rest] = argv;
  if (
    rawAction !== "reject" &&
    rawAction !== "keep" &&
    rawAction !== "unblock"
  ) {
    console.error(
      "用法: tsx scripts/moderate-software.ts <reject|keep|unblock> [--targets \"id1,id2\"] [--base-ref origin/main] [--reason \"...\"] [--no-blacklist] [id1 id2 ...]"
    );
    process.exit(1);
  }

  let baseRef = "origin/main";
  let reason =
    rawAction === "keep"
      ? "PR 审核阶段未入选（/keep 过滤）"
      : "人工审核下架剔除";
  let blacklist = true;
  const targetInputs: string[] = [];

  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg === "--targets" && i + 1 < rest.length) {
      targetInputs.push(rest[++i]);
    } else if (arg === "--base-ref" && i + 1 < rest.length) {
      baseRef = rest[++i];
    } else if (arg === "--reason" && i + 1 < rest.length) {
      reason = rest[++i];
    } else if (arg === "--no-blacklist") {
      blacklist = false;
    } else if (!arg.startsWith("--")) {
      targetInputs.push(arg);
    }
  }

  const targets = parseTokens(targetInputs);
  if (targets.length === 0) {
    console.error("错误: 请至少提供一个软件 id 或 owner/repo 仓库名。");
    process.exit(1);
  }

  return {
    action: rawAction,
    targets,
    baseRef,
    reason,
    blacklist,
  };
}

function loadRejectedCatalog(): RejectedCatalog {
  if (!fs.existsSync(REJECTED_PATH)) {
    return {
      meta: { updatedAt: new Date().toISOString(), totalCount: 0 },
      items: [],
    };
  }
  return RejectedCatalogSchema.parse(
    JSON.parse(fs.readFileSync(REJECTED_PATH, "utf-8"))
  );
}

function loadBaseCatalogRepos(baseRef: string): Set<string> {
  const raw = execFileSync("git", ["show", `${baseRef}:data/software.json`], {
    encoding: "utf-8",
    maxBuffer: 30 * 1024 * 1024,
  });
  const baseCatalog = SoftwareCatalogSchema.parse(JSON.parse(raw));
  return new Set(baseCatalog.items.map((item) => item.repo.toLowerCase()));
}

function matchesToken(item: SoftwareItem, tokens: Set<string>): boolean {
  return (
    tokens.has(item.id.toLowerCase()) ||
    tokens.has(item.repo.toLowerCase()) ||
    tokens.has(item.name.toLowerCase())
  );
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const targetSet = new Set(opts.targets);

  const catalog: SoftwareCatalog = SoftwareCatalogSchema.parse(
    JSON.parse(fs.readFileSync(CATALOG_PATH, "utf-8"))
  );
  const rejected = loadRejectedCatalog();
  const nowIso = new Date().toISOString();

  if (opts.action === "unblock") {
    const before = rejected.items.length;
    rejected.items = rejected.items.filter(
      (entry) =>
        !targetSet.has(entry.repo.toLowerCase()) &&
        !(entry.id && targetSet.has(entry.id.toLowerCase()))
    );
    const removedCount = before - rejected.items.length;
    rejected.meta.updatedAt = nowIso;
    rejected.meta.totalCount = rejected.items.length;
    RejectedCatalogSchema.parse(rejected);
    fs.writeFileSync(
      REJECTED_PATH,
      `${JSON.stringify(rejected, null, 2)}\n`,
      "utf-8"
    );
    console.log(`已从黑名单移出 ${removedCount} 条记录。`);
    return;
  }

  let toRemove: SoftwareItem[] = [];
  let keptNewItems: SoftwareItem[] = [];

  if (opts.action === "keep") {
    const baseRepos = loadBaseCatalogRepos(opts.baseRef);
    const prNewItems = catalog.items.filter(
      (item) => !baseRepos.has(item.repo.toLowerCase())
    );

    if (prNewItems.length === 0) {
      throw new Error(
        `当前分支相对 ${opts.baseRef} 没有新增软件，无法执行 /keep。`
      );
    }

    keptNewItems = prNewItems.filter((item) => matchesToken(item, targetSet));
    if (keptNewItems.length === 0) {
      throw new Error(
        `/keep 参数未匹配到任何本次新增软件，已中止操作以防误删。可选 ID: ${prNewItems
          .map((i) => i.id)
          .join(", ")}`
      );
    }

    const keptRepoSet = new Set(keptNewItems.map((i) => i.repo.toLowerCase()));
    toRemove = prNewItems.filter(
      (item) => !keptRepoSet.has(item.repo.toLowerCase())
    );
  } else {
    toRemove = catalog.items.filter((item) => matchesToken(item, targetSet));
  }

  if (toRemove.length === 0) {
    const msg = `未在当前 software.json 中找到匹配的软件: ${opts.targets.join(", ")}`;
    console.warn(msg);
    fs.writeFileSync(
      MODERATE_REPORT_PATH,
      `未找到匹配的待处理软件：\`${opts.targets.join(", ")}\`，本次未产生变更。\n`,
      "utf-8"
    );
    return;
  }

  const removeRepoSet = new Set(toRemove.map((i) => i.repo.toLowerCase()));
  catalog.items = catalog.items.filter(
    (item) => !removeRepoSet.has(item.repo.toLowerCase())
  );
  catalog.meta.totalCount = catalog.items.length;
  catalog.meta.lastSyncedAt = nowIso;

  SoftwareCatalogSchema.parse(catalog);
  fs.writeFileSync(
    CATALOG_PATH,
    `${JSON.stringify(catalog, null, 2)}\n`,
    "utf-8"
  );

  if (opts.blacklist) {
    const existingRejected = new Set(
      rejected.items.map((r) => r.repo.toLowerCase())
    );
    for (const item of toRemove) {
      if (!existingRejected.has(item.repo.toLowerCase())) {
        rejected.items.push({
          repo: item.repo,
          id: item.id,
          name: item.name,
          reason: opts.reason,
          rejectedAt: nowIso.slice(0, 10),
        });
        existingRejected.add(item.repo.toLowerCase());
      }
    }
    rejected.meta.updatedAt = nowIso;
    rejected.meta.totalCount = rejected.items.length;
    RejectedCatalogSchema.parse(rejected);
    fs.writeFileSync(
      REJECTED_PATH,
      `${JSON.stringify(rejected, null, 2)}\n`,
      "utf-8"
    );
  }

  const reportLines: string[] = [
    `已处理完成（操作: \`/${opts.action}\`）：`,
    ``,
    `- **已移除软件（${toRemove.length} 款）**：${toRemove
      .map((i) => `**${i.name}** (\`${i.id}\` / \`${i.repo}\`)`)
      .join("、")}`,
    `- **黑名单防复发**：${
      opts.blacklist ? "已加入 `data/rejected.json`，后续抓榜将自动跳过" : "未拉黑（后续仍可能被抓取）"
    }`,
  ];

  if (opts.action === "keep") {
    reportLines.push(
      `- **本次保留的新增软件（${keptNewItems.length} 款）**：${keptNewItems
        .map((i) => `**${i.name}** (\`${i.id}\`)`)
        .join("、")}`
    );
  }

  reportLines.push(`- **当前库内剩余总软件数**：${catalog.items.length} 款`);

  const reportText = `${reportLines.join("\n")}\n`;
  fs.writeFileSync(MODERATE_REPORT_PATH, reportText, "utf-8");
  console.log(reportText);
}

main();
