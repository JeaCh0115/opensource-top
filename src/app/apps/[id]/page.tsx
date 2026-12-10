import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Code2,
  Download,
  ExternalLink,
  GitFork,
  Globe,
  Monitor,
  Scale,
  Star,
  Tag,
  TrendingUp,
  Gem,
  Award,
  MessageSquare,
} from "lucide-react";
import {
  getAllSoftware,
  getCatalog,
  getNicheSoftware,
  getRelatedSoftware,
  getSoftwareById,
} from "@/lib/catalog";
import {
  CATEGORY_MAP,
  NICHE_GRADUATION_STARS,
  NICHE_SOURCE_LABELS,
} from "@/lib/constants";
import { formatCompactNumber, formatDate } from "@/lib/utils";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { Badge } from "@/components/ui/badge";

interface AppDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  return getAllSoftware().map((item) => ({
    id: item.id,
  }));
}

export async function generateMetadata({
  params,
}: AppDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const item = getSoftwareById(id);

  if (!item) {
    return { title: "未找到软件" };
  }

  return {
    title: `${item.name} - 开源软件介绍、使用文档与下载地址`,
    description: item.tagline,
  };
}

export default async function AppDetailPage({ params }: AppDetailPageProps) {
  const { id } = await params;
  const item = getSoftwareById(id);

  if (!item) {
    notFound();
  }

  const catalog = getCatalog();
  const nicheCount = getNicheSoftware().length;
  const isNiche = item.tier === "niche";
  const categoryMeta = CATEGORY_MAP[item.category];
  const related = getRelatedSoftware(item, 3);
  const paragraphs = item.description.split(/\n\s*\n/).filter(Boolean);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        totalCount={catalog.items.length}
        nicheCount={nicheCount}
        lastSyncedAt={catalog.meta.lastSyncedAt}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* 返回导航 */}
        <div className="mb-6">
          <Link
            href={isNiche ? "/niche/" : "/"}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>
              {isNiche ? "返回小众宝藏榜" : "返回开源软件 TOP 榜"}
            </span>
          </Link>
        </div>

        {/* 头部概览卡片 */}
        <section className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4 sm:gap-5">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-border bg-muted/40 sm:h-20 sm:w-20">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.logo}
                  alt={`${item.name} logo`}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                    {item.name}
                  </h1>
                  <Badge variant="subtle" className="font-mono text-xs">
                    {item.latestVersion}
                  </Badge>
                  <Badge variant="outline">{categoryMeta.label}</Badge>
                  {isNiche && (
                    <Badge
                      variant="outline"
                      className="border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                    >
                      <Gem className="mr-1 h-3 w-3" />
                      小众宝藏榜
                    </Badge>
                  )}
                  {!isNiche && item.niche?.graduatedFromNiche && (
                    <Badge
                      variant="outline"
                      className="border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                    >
                      <Award className="mr-1 h-3 w-3" />
                      黑马晋升 TOP 榜
                    </Badge>
                  )}
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  {item.tagline}
                </p>
                {item.alternativeTo.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Badge variant="amber">
                      可平替商业软件：{item.alternativeTo.join(" / ")}
                    </Badge>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 核心跳转直达按钮组 */}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border/70 pt-6">
            <a
              href={item.urls.download}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            >
              <Download className="h-4 w-4" />
              <span>立即下载 (Releases)</span>
            </a>

            <a
              href={item.urls.docs}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              <BookOpen className="h-4 w-4" />
              <span>使用文档 (Docs)</span>
            </a>

            <a
              href={item.urls.repo}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              <ExternalLink className="h-4 w-4" />
              <span>开源地址 ({item.repo})</span>
            </a>

            {item.urls.homepage && item.urls.homepage !== item.urls.repo && (
              <a
                href={item.urls.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent"
              >
                <Globe className="h-4 w-4" />
                <span>官方网站</span>
              </a>
            )}
            {item.niche?.hnUrl && (
              <a
                href={item.niche.hnUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-orange-500/30 bg-orange-500/10 px-4 text-sm font-medium text-orange-700 transition-colors hover:bg-orange-500/15 dark:text-orange-300"
              >
                <MessageSquare className="h-4 w-4" />
                <span>Show HN 讨论</span>
              </a>
            )}
          </div>
        </section>

        {/* 数据概览条 */}
        <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span>累计 GitHub Stars</span>
            </div>
            <p className="mt-1.5 text-xl font-bold tabular-nums">
              {item.stars.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
              <span>日 / 周 / 月增量</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold tabular-nums sm:text-base">
              +{formatCompactNumber(item.trending.dailyStars)} / +
              {formatCompactNumber(item.trending.weeklyStars)} / +
              {formatCompactNumber(item.trending.monthlyStars)}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <GitFork className="h-3.5 w-3.5" />
              <span>社区 Forks</span>
            </div>
            <p className="mt-1.5 text-xl font-bold tabular-nums">
              {formatCompactNumber(item.forks)}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              <span>最近更新</span>
            </div>
            <p className="mt-1.5 text-base font-semibold tabular-nums">
              {formatDate(item.updatedAt)}
            </p>
          </div>
        </section>

        {/* 主体左右分栏 */}
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* 左栏：痛点与详细功能介绍 */}
          <div className="space-y-6 lg:col-span-2">
            {/* 能够解决用户哪些问题 */}
            <section className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-bold tracking-tight">
                能够解决用户哪些问题？
              </h2>
              <ul className="mt-4 space-y-3">
                {item.solves.map((solve, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span className="text-foreground/90">{solve}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* 软件功能介绍 */}
            <section className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-bold tracking-tight">功能详细介绍</h2>
              <div className="mt-4 space-y-3 text-sm leading-7 text-muted-foreground sm:text-[15px]">
                {paragraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            </section>

            {/* 项目预览图 */}
            {item.previewImage && (
              <section className="overflow-hidden rounded-2xl border border-border bg-card p-4">
                <h2 className="mb-3 px-2 text-sm font-semibold text-muted-foreground">
                  项目名片预览 (GitHub OpenGraph)
                </h2>
                <div className="overflow-hidden rounded-xl border border-border/60 bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewImage}
                    alt={`${item.name} 预览`}
                    className="h-auto w-full object-cover"
                    loading="lazy"
                  />
                </div>
              </section>
            )}
          </div>

          {/* 右栏：技术规格与标签 */}
          <aside className="space-y-6">
            <section className="rounded-2xl border border-border bg-card p-6 space-y-5">
              <h2 className="text-base font-bold">软件规格参数</h2>

              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Scale className="h-4 w-4" />
                    开源协议
                  </span>
                  <span className="font-medium">{item.license}</span>
                </div>

                <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Code2 className="h-4 w-4" />
                    开发语言
                  </span>
                  <span className="font-medium">{item.language}</span>
                </div>

                <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    创建日期
                  </span>
                  <span className="font-medium tabular-nums">
                    {formatDate(item.createdAt)}
                  </span>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Monitor className="h-3.5 w-3.5" />
                  <span>支持平台 (Platforms)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.platforms.map((plat) => (
                    <Badge key={plat} variant="secondary">
                      {plat}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Tag className="h-3.5 w-3.5" />
                  <span>特性标签 (Tags)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {item.tags.map((tag) => (
                    <Badge key={tag} variant="outline">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              </div>
            </section>

            {/* 榜单排名概览 */}
            {isNiche && item.niche ? (
              <section className="rounded-2xl border border-violet-500/25 bg-card p-6 space-y-3">
                <h2 className="flex items-center gap-1.5 text-base font-bold">
                  <Gem className="h-4 w-4 text-violet-500" />
                  <span>小众宝藏指数</span>
                </h2>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-violet-500/10 px-3 py-2">
                    <span className="text-muted-foreground">宝藏综合分</span>
                    <span className="font-bold text-violet-700 tabular-nums dark:text-violet-300">
                      {item.niche.gemScore} / 100
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                    <span className="text-muted-foreground">垂直实用评估</span>
                    <span className="font-semibold tabular-nums">
                      {item.niche.utilityScore} / 100
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                    <span className="text-muted-foreground">发现渠道</span>
                    <span className="font-semibold">
                      {NICHE_SOURCE_LABELS[item.niche.discoverySource]}
                    </span>
                  </div>
                  <div className="rounded-lg bg-muted/50 px-3 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">
                        晋升 TOP 榜进度
                      </span>
                      <span className="font-semibold tabular-nums">
                        {item.stars.toLocaleString()} /{" "}
                        {NICHE_GRADUATION_STARS.toLocaleString()} ★
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-violet-500"
                        style={{
                          width: `${Math.min(100, Math.round((item.stars / NICHE_GRADUATION_STARS) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </section>
            ) : (
              <section className="rounded-2xl border border-border bg-card p-6 space-y-3">
                <h2 className="text-base font-bold">各榜单表现</h2>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                    <span className="text-muted-foreground">日榜热度增量</span>
                    <span className="font-semibold tabular-nums">
                      +{item.trending.dailyStars} Stars
                      {item.trending.dailyRank
                        ? ` (#${item.trending.dailyRank})`
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                    <span className="text-muted-foreground">周榜热度增量</span>
                    <span className="font-semibold tabular-nums">
                      +{item.trending.weeklyStars} Stars
                      {item.trending.weeklyRank
                        ? ` (#${item.trending.weeklyRank})`
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                    <span className="text-muted-foreground">月榜热度增量</span>
                    <span className="font-semibold tabular-nums">
                      +{item.trending.monthlyStars} Stars
                      {item.trending.monthlyRank
                        ? ` (#${item.trending.monthlyRank})`
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                    <span className="text-muted-foreground">年度综合热度</span>
                    <span className="font-semibold tabular-nums">
                      {Math.round(item.trending.yearlyScore)}
                    </span>
                  </div>
                </div>
              </section>
            )}
          </aside>
        </div>

        {/* 同分类推荐 */}
        {related.length > 0 && (
          <section className="mt-10 space-y-4">
            <h2 className="text-lg font-bold tracking-tight">
              同领域「{categoryMeta.label}」热门开源软件
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {related.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/apps/${rel.id}/`}
                  className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-sm"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rel.logo}
                        alt={rel.name}
                        className="h-9 w-9 rounded-lg border border-border object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold group-hover:text-primary">
                          {rel.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          ★ {formatCompactNumber(rel.stars)}
                        </p>
                      </div>
                    </div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {rel.tagline}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
