"use client";

import * as React from "react";
import Fuse from "fuse.js";
import {
  Search,
  X,
  RotateCcw,
  Flame,
  Layers,
  Monitor,
  Scale,
  SlidersHorizontal,
} from "lucide-react";
import type {
  Category,
  Platform,
  RankingPeriod,
  SoftwareItem,
} from "@/lib/schema";
import {
  CATEGORIES,
  PLATFORMS,
  RANKING_PERIODS,
} from "@/lib/constants";
import { cn, formatDateTime, sortByPeriod } from "@/lib/utils";
import { SoftwareRankCard } from "./software-rank-card";
import { Button } from "./ui/button";

interface RankingBoardProps {
  items: SoftwareItem[];
  lastSyncedAt: string;
}

export function RankingBoard({ items, lastSyncedAt }: RankingBoardProps) {
  const [period, setPeriod] = React.useState<RankingPeriod>("daily");
  const [selectedCategory, setSelectedCategory] = React.useState<
    Category | "all"
  >("all");
  const [selectedPlatform, setSelectedPlatform] = React.useState<
    Platform | "all"
  >("all");
  const [selectedLicense, setSelectedLicense] = React.useState<string>("all");
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  // 支持按 `/` 快捷键聚焦搜索框
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // 提取已有开源协议列表
  const licenses = React.useMemo(() => {
    const set = new Set(items.map((item) => item.license));
    return Array.from(set).sort();
  }, [items]);

  // 统计各分类数量
  const categoryCounts = React.useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    for (const item of items) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  // 构建 Fuse.js 模糊搜索实例
  const fuse = React.useMemo(() => {
    return new Fuse(items, {
      keys: [
        { name: "name", weight: 0.35 },
        { name: "alternativeTo", weight: 0.25 },
        { name: "tagline", weight: 0.2 },
        { name: "solves", weight: 0.15 },
        { name: "tags", weight: 0.1 },
        { name: "repo", weight: 0.05 },
      ],
      threshold: 0.35,
      ignoreLocation: true,
    });
  }, [items]);

  // 综合筛选与排序结果
  const filteredAndSorted = React.useMemo(() => {
    let baseList = items;

    const trimmed = searchQuery.trim();
    if (trimmed.length > 0) {
      baseList = fuse.search(trimmed).map((res) => res.item);
    }

    const filtered = baseList.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) {
        return false;
      }
      if (
        selectedPlatform !== "all" &&
        !item.platforms.includes(selectedPlatform)
      ) {
        return false;
      }
      if (selectedLicense !== "all" && item.license !== selectedLicense) {
        return false;
      }
      return true;
    });

    // 若用户输入了搜索词，保持搜索相关性还是按榜单排序？
    // 榜单产品下，按当前选中榜单排序更符合预期（同时搜索已经精准缩小范围）
    return sortByPeriod(filtered, period);
  }, [
    items,
    fuse,
    searchQuery,
    selectedCategory,
    selectedPlatform,
    selectedLicense,
    period,
  ]);

  const activePeriodMeta = RANKING_PERIODS.find((p) => p.id === period)!;
  const hasFilters =
    selectedCategory !== "all" ||
    selectedPlatform !== "all" ||
    selectedLicense !== "all" ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setSelectedCategory("all");
    setSelectedPlatform("all");
    setSelectedLicense("all");
    setSearchQuery("");
  };

  return (
    <div className="space-y-6">
      {/* Hero & 搜索栏 */}
      <section className="relative overflow-hidden rounded-3xl border border-border/80 bg-gradient-to-br from-primary/5 via-card to-card p-6 shadow-sm sm:p-8">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <Flame className="h-3.5 w-3.5" />
            <span>每日严选 · 客观数据驱动 · 开箱即用</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
            发现真正好用的开源软件 TOP 榜
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            聚合日榜、周榜、月榜、年榜与总榜趋势，清晰呈现每款软件的
            <strong className="font-medium text-foreground">核心功能</strong>、
            <strong className="font-medium text-foreground">解决痛点</strong>、
            <strong className="font-medium text-foreground">使用文档</strong>与
            <strong className="font-medium text-foreground">直达下载地址</strong>
            ，告别商业软件订阅焦虑。
          </p>
        </div>

        {/* 搜索输入框 */}
        <div className="mt-6 max-w-2xl">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-muted-foreground" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索软件名、解决的痛点（如 远程桌面 / 相册）、或平替软件（如 Notion / TeamViewer）..."
              className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-20 text-sm shadow-sm transition-colors placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="清空搜索"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3 hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground sm:inline-block">
                /
              </kbd>
            )}
          </div>
        </div>
      </section>

      {/* 榜单时间维度 Tabs */}
      <section className="space-y-4">
        <div className="flex flex-col items-center justify-between gap-3 lg:flex-row">
          <div
            role="tablist"
            aria-label="榜单时间周期"
            className="inline-flex max-w-full shrink-0 flex-wrap justify-center gap-1.5 rounded-2xl border border-border bg-muted/50 p-1.5 sm:flex-nowrap"
          >
            {RANKING_PERIODS.map((p) => {
              const isActive = period === p.id;
              return (
                <button
                  key={p.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setPeriod(p.id)}
                  className={cn(
                    "flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium transition-all",
                    isActive
                      ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{p.label}</span>
                  <span className="hidden text-[11px] opacity-60 sm:inline">
                    {p.englishLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs text-muted-foreground lg:flex-nowrap lg:justify-end lg:whitespace-nowrap lg:text-right">
            <span>{activePeriodMeta.subtitle}</span>
            <span className="text-border">|</span>
            <span className="tabular-nums" title="北京时间 (UTC+8)">
              同步：{formatDateTime(lastSyncedAt)}
            </span>
          </div>
        </div>

        {/* 场景分类胶囊筛选 */}
        <div className="space-y-3 rounded-2xl border border-border/70 bg-card/60 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Layers className="h-3.5 w-3.5" />
            <span>场景分类 (Categories)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                selectedCategory === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
            >
              <span>全部软件</span>
              <span className="opacity-75">{categoryCounts.all ?? 0}</span>
            </button>
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  title={cat.description}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  )}
                >
                  <span>{cat.label}</span>
                  <span className="opacity-75">
                    {categoryCounts[cat.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 平台 & 开源协议二级过滤 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <Monitor className="h-3.5 w-3.5 text-muted-foreground" />
                <label
                  htmlFor="platform-select"
                  className="text-xs text-muted-foreground"
                >
                  平台:
                </label>
                <select
                  id="platform-select"
                  value={selectedPlatform}
                  onChange={(e) =>
                    setSelectedPlatform(e.target.value as Platform | "all")
                  }
                  className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs focus:border-primary focus:outline-none"
                >
                  <option value="all">全部平台</option>
                  {PLATFORMS.map((plat) => (
                    <option key={plat} value={plat}>
                      {plat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <Scale className="h-3.5 w-3.5 text-muted-foreground" />
                <label
                  htmlFor="license-select"
                  className="text-xs text-muted-foreground"
                >
                  协议:
                </label>
                <select
                  id="license-select"
                  value={selectedLicense}
                  onChange={(e) => setSelectedLicense(e.target.value)}
                  className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs focus:border-primary focus:outline-none"
                >
                  <option value="all">全部开源协议</option>
                  {licenses.map((lic) => (
                    <option key={lic} value={lic}>
                      {lic}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                共匹配{" "}
                <strong className="font-semibold text-foreground">
                  {filteredAndSorted.length}
                </strong>{" "}
                款软件
              </span>
              {hasFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-7 px-2 text-xs text-primary"
                >
                  <RotateCcw className="h-3 w-3" />
                  重置
                </Button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 榜单列表 */}
      <section aria-label="软件排行榜列表" className="space-y-3">
        {filteredAndSorted.length > 0 ? (
          filteredAndSorted.map((item, idx) => (
            <SoftwareRankCard
              key={item.id}
              item={item}
              rank={idx + 1}
              period={period}
            />
          ))
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 py-16 text-center">
            <p className="text-base font-medium text-foreground">
              没有找到符合当前条件的开源软件
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              可以尝试更换搜索关键词（如软件名称、商业平替软件）或重置筛选条件
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={resetFilters}
              className="mt-4"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              显示全部榜单软件
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
