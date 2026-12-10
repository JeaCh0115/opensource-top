import Link from "next/link";
import {
  Star,
  Download,
  BookOpen,
  ExternalLink,
  ArrowUpRight,
  CheckCircle2,
  TrendingUp,
  Gem,
  Award,
} from "lucide-react";
import type { RankingPeriod, SoftwareItem } from "@/lib/schema";
import { CATEGORY_MAP, NICHE_SOURCE_LABELS } from "@/lib/constants";
import { cn, formatCompactNumber, getPeriodDeltaBadge } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface SoftwareRankCardProps {
  item: SoftwareItem;
  rank: number;
  period?: RankingPeriod;
  mode?: "top" | "niche";
}

export function SoftwareRankCard({
  item,
  rank,
  period = "daily",
  mode = "top",
}: SoftwareRankCardProps) {
  const categoryMeta = CATEGORY_MAP[item.category];
  const delta = getPeriodDeltaBadge(item, period);
  const nicheSourceLabel = item.niche?.discoverySource
    ? NICHE_SOURCE_LABELS[item.niche.discoverySource]
    : null;

  const rankBadgeStyle =
    rank === 1
      ? "bg-amber-500 text-white shadow-sm ring-2 ring-amber-500/20"
      : rank === 2
        ? "bg-slate-400 text-white shadow-sm ring-2 ring-slate-400/20 dark:bg-slate-500"
        : rank === 3
          ? "bg-orange-600/90 text-white shadow-sm ring-2 ring-orange-500/20"
          : "bg-muted text-muted-foreground";

  return (
    <article className="group relative flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-card p-4 shadow-sm transition-all hover:border-primary/40 hover:shadow-md sm:flex-row sm:items-center sm:p-5">
      {/* 左侧：排名 + Logo + 主体信息 */}
      <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:gap-4">
        {/* 排名序号 */}
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold tabular-nums",
            rankBadgeStyle
          )}
          title={`当前榜单第 ${rank} 名`}
        >
          {rank}
        </div>

        {/* 软件 Logo */}
        <Link
          href={`/apps/${item.id}/`}
          className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-border bg-muted/40"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.logo}
            alt={`${item.name} logo`}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
        </Link>

        {/* 文字信息 */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/apps/${item.id}/`}
              className="text-base font-bold tracking-tight text-foreground transition-colors hover:text-primary sm:text-lg"
            >
              {item.name}
            </Link>
            <Badge variant="subtle" className="font-mono text-[11px]">
              {item.latestVersion}
            </Badge>
            <Badge variant="outline" className="text-[11px]">
              {categoryMeta.label}
            </Badge>
            <Badge variant="subtle" className="hidden text-[11px] sm:inline-flex">
              {item.license}
            </Badge>
            {mode === "top" && item.niche?.graduatedFromNiche && (
              <Badge
                variant="outline"
                className="border-violet-500/30 bg-violet-500/10 text-[11px] text-violet-700 dark:text-violet-300"
                title="该软件曾入选小众宝藏榜，因关注度突破门槛已毕业晋升至 TOP 榜"
              >
                <Award className="mr-1 h-3 w-3" />
                黑马晋升
              </Badge>
            )}
            {mode === "niche" && nicheSourceLabel && (
              <Badge
                variant="outline"
                className="border-violet-500/25 bg-violet-500/10 text-[11px] text-violet-700 dark:text-violet-300"
              >
                {nicheSourceLabel}
              </Badge>
            )}
          </div>

          <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {item.tagline}
          </p>

          {/* 痛点预览 */}
          {item.solves.length > 0 && (
            <div className="flex items-start gap-1.5 pt-0.5 text-xs text-foreground/80">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span className="line-clamp-1">{item.solves[0]}</span>
            </div>
          )}

          {/* 平台与平替标签 */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {item.alternativeTo.length > 0 && (
              <Badge variant="amber" className="text-[11px]">
                平替 {item.alternativeTo.slice(0, 2).join(" / ")}
              </Badge>
            )}
            {item.platforms.slice(0, 5).map((plat) => (
              <span
                key={plat}
                className="rounded-md bg-secondary/80 px-1.5 py-0.5 text-[11px] font-medium text-secondary-foreground"
              >
                {plat}
              </span>
            ))}
            {item.platforms.length > 5 && (
              <span className="text-[11px] text-muted-foreground">
                +{item.platforms.length - 5}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 右侧：榜单数据与快捷操作 */}
      <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-t border-border/60 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
        {/* 热度与 Star 指标 */}
        <div className="flex items-center gap-2 sm:flex-col sm:items-end sm:gap-1">
          {mode === "niche" ? (
            <>
              <div className="inline-flex items-center gap-1 rounded-lg border border-violet-500/25 bg-violet-500/10 px-2.5 py-1 text-xs font-semibold text-violet-700 tabular-nums dark:text-violet-300">
                <Gem className="h-3.5 w-3.5" />
                <span>宝藏分 {item.niche?.gemScore ?? 80}</span>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {formatCompactNumber(item.stars)}
                </span>
                {item.niche?.hnPoints ? (
                  <span>· HN {item.niche.hnPoints}↑</span>
                ) : null}
              </div>
            </>
          ) : period !== "all-time" ? (
            <>
              <div className="inline-flex items-center gap-1 rounded-lg border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary tabular-nums">
                <TrendingUp className="h-3.5 w-3.5" />
                <span>
                  {period === "yearly"
                    ? `${delta.label} ${delta.value}`
                    : `+${formatCompactNumber(delta.value)} ${delta.label}`}
                </span>
              </div>
              <div className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span>{formatCompactNumber(item.stars)}</span>
              </div>
            </>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-700 tabular-nums dark:text-amber-300">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span>{formatCompactNumber(item.stars)} Stars</span>
            </div>
          )}
        </div>

        {/* 快捷外链按钮组 */}
        <div className="flex items-center gap-1.5">
          <a
            href={item.urls.download}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-primary px-2.5 text-xs font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
            title="前往官方下载页面"
          >
            <Download className="h-3.5 w-3.5" />
            <span>下载</span>
          </a>
          <a
            href={item.urls.docs}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            title="查看使用文档"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden md:inline">文档</span>
          </a>
          <a
            href={item.urls.repo}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            title={`查看 GitHub 源码 (${item.repo})`}
            aria-label={`查看 ${item.name} 开源仓库`}
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <Link
            href={`/apps/${item.id}/`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
            title="查看软件详情"
            aria-label={`查看 ${item.name} 详情`}
          >
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
