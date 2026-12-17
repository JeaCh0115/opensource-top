"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Ban,
  Check,
  Copy,
  Download,
  ExternalLink,
  GitPullRequest,
  Search,
  ShieldAlert,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import type {
  RejectedCatalog,
  SoftwareItem,
  SoftwareTier,
} from "@/lib/schema";
import { CATEGORY_MAP } from "@/lib/constants";
import { cn, formatCompactNumber } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

interface ManageBoardProps {
  items: SoftwareItem[];
  rejected: RejectedCatalog;
  githubRepo: string;
}

type ManageTab = "published" | "pr-helper" | "blacklist";

export function ManageBoard({
  items,
  rejected,
  githubRepo,
}: ManageBoardProps) {
  const [activeTab, setActiveTab] = React.useState<ManageTab>("published");
  const [query, setQuery] = React.useState("");
  const [tierFilter, setTierFilter] = React.useState<SoftwareTier | "all">(
    "all"
  );
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  // PR 审核指令生成器状态
  const [prMode, setPrMode] = React.useState<"keep" | "reject">("keep");
  const [prInputIds, setPrInputIds] = React.useState("");

  const filteredItems = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (tierFilter !== "all" && item.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.repo.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q)
      );
    });
  }, [items, query, tierFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedItems = React.useMemo(
    () => items.filter((i) => selectedIds.includes(i.id)),
    [items, selectedIds]
  );

  const targetsCsv = selectedIds.join(", ");
  const cliCommand =
    selectedIds.length > 0
      ? `npm run remove:app -- ${selectedIds.join(" ")}`
      : "";
  const removeWorkflowUrl = `https://github.com/${githubRepo}/actions/workflows/remove-software.yml`;
  const pullsUrl = `https://github.com/${githubRepo}/pulls`;

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // 忽略剪贴板权限异常
    }
  };

  const downloadCleanedJson = () => {
    const selectedSet = new Set(selectedIds);
    const remaining = items.filter((i) => !selectedSet.has(i.id));
    const payload = {
      meta: {
        lastSyncedAt: new Date().toISOString(),
        totalCount: remaining.length,
        sources: ["Manual Export from /manage/"],
      },
      items: remaining,
    };
    const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "software.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const normalizedPrTokens = prInputIds
    .split(/[\s,，;；]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");
  const generatedPrCommand = normalizedPrTokens
    ? `/${prMode} ${normalizedPrTokens}`
    : `/${prMode} id1, id2, id3`;

  return (
    <div className="space-y-6">
      {/* 顶部返回与介绍 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>返回榜单首页</span>
        </Link>

        <a
          href={pullsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
        >
          <GitPullRequest className="h-3.5 w-3.5 text-primary" />
          <span>前往 GitHub PR 审核队列</span>
          <ExternalLink className="h-3 w-3 opacity-60" />
        </a>
      </div>

      <section className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-700 dark:text-rose-300">
            <Trash2 className="h-3.5 w-3.5" />
            <span>软件下架 · PR 审核裁剪 · 黑名单防复发</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            软件下架与审核管理中心
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            勾选需要下架的已发布软件，一键生成 GitHub Actions 下架参数或本地
            CLI 命令（自动加入{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
              data/rejected.json
            </code>{" "}
            黑名单防止后续抓榜再次推荐）；在 PR 审核阶段可快速生成{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
              /keep
            </code>{" "}
            或{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
              /reject
            </code>{" "}
            机器人指令，批量保留或剔除候选软件，无需手动编辑 JSON。
          </p>
        </div>

        {/* 子标签页 */}
        <div className="mt-6 inline-flex flex-wrap gap-1.5 rounded-2xl border border-border bg-muted/50 p-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("published")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-all sm:text-sm",
              activeTab === "published"
                ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>已发布软件删减 ({items.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("pr-helper")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-all sm:text-sm",
              activeTab === "pr-helper"
                ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <GitPullRequest className="h-3.5 w-3.5" />
            <span>PR 审核筛选助手</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("blacklist")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-all sm:text-sm",
              activeTab === "blacklist"
                ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Ban className="h-3.5 w-3.5" />
            <span>黑名单记录 ({rejected.items.length})</span>
          </button>
        </div>
      </section>

      {/* Tab 1: 已发布软件勾选删减 */}
      {activeTab === "published" && (
        <div className="space-y-4">
          {/* 操作面板（有选中项时高亮展开） */}
          {selectedIds.length > 0 && (
            <section className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-rose-700 dark:text-rose-300">
                    已勾选 {selectedIds.length} 款待下架软件：
                  </span>
                  {selectedItems.map((item) => (
                    <Badge
                      key={item.id}
                      variant="outline"
                      className="gap-1 border-rose-500/30 bg-background pr-1"
                    >
                      <span>{item.name}</span>
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.id)}
                        className="rounded p-0.5 hover:bg-muted"
                        aria-label={`取消选择 ${item.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds([])}
                  className="h-7 text-xs"
                >
                  清空勾选
                </Button>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {/* 方式一：GitHub 网页一键下架 */}
                <div className="rounded-xl border border-border bg-background p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-foreground">
                    方式 A：在 GitHub 网页直接下架并重部署（推荐）
                  </p>
                  <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 font-mono text-xs">
                    <span className="flex-1 truncate">{targetsCsv}</span>
                    <button
                      type="button"
                      onClick={() => copyText(targetsCsv, "csv")}
                      className="inline-flex items-center gap-1 rounded bg-background px-2 py-1 text-[11px] font-sans font-medium shadow-sm hover:bg-accent"
                    >
                      {copiedKey === "csv" ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedKey === "csv" ? "已复制" : "复制 ID"}</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={removeWorkflowUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => copyText(targetsCsv, "csv")}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
                    >
                      <span>复制 ID 并打开 GitHub Actions 下架页</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>

                {/* 方式二：本地 CLI 命令 */}
                <div className="rounded-xl border border-border bg-background p-4 space-y-2.5">
                  <p className="text-xs font-semibold text-foreground">
                    方式 B：在本地终端运行下架命令（或导出 JSON）
                  </p>
                  <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 font-mono text-xs">
                    <Terminal className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="flex-1 truncate">{cliCommand}</span>
                    <button
                      type="button"
                      onClick={() => copyText(cliCommand, "cli")}
                      className="inline-flex items-center gap-1 rounded bg-background px-2 py-1 text-[11px] font-sans font-medium shadow-sm hover:bg-accent"
                    >
                      {copiedKey === "cli" ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedKey === "cli" ? "已复制" : "复制"}</span>
                    </button>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={downloadCleanedJson}
                    className="h-8 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>下载移除后的 software.json</span>
                  </Button>
                </div>
              </div>
            </section>
          )}

          {/* 搜索与过滤条 */}
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="输入软件名、ID 或仓库路径筛选..."
                className="h-9 w-full rounded-xl border border-input bg-background pl-9 pr-8 text-sm focus:border-primary focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-muted-foreground">所属榜单:</span>
              {(
                [
                  { id: "all", label: "全部" },
                  { id: "top", label: "TOP 榜" },
                  { id: "niche", label: "小众宝藏榜" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTierFilter(t.id)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 font-medium transition-colors",
                    tierFilter === t.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* 列表勾选表格 */}
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="divide-y divide-border/70">
              {filteredItems.map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/40",
                      checked && "bg-rose-500/5"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelect(item.id)}
                        className="h-4 w-4 rounded border-border accent-rose-600"
                      />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.logo}
                        alt={item.name}
                        className="h-8 w-8 shrink-0 rounded-lg border border-border object-cover"
                        loading="lazy"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm">
                            {item.name}
                          </span>
                          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                            {item.id}
                          </code>
                          <Badge variant="outline" className="text-[10px]">
                            {item.tier === "niche" ? "小众榜" : "TOP 榜"}
                          </Badge>
                          <Badge variant="subtle" className="text-[10px]">
                            {CATEGORY_MAP[item.category].label}
                          </Badge>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.repo} · {item.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                      <div>★ {formatCompactNumber(item.stars)}</div>
                      <Link
                        href={`/apps/${item.id}/`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[11px] text-primary hover:underline"
                      >
                        详情
                      </Link>
                    </div>
                  </label>
                );
              })}
              {filteredItems.length === 0 && (
                <div className="py-12 text-center text-sm text-muted-foreground">
                  没有匹配的已发布软件
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: PR 审核筛选助手 */}
      {activeTab === "pr-helper" && (
        <section className="rounded-2xl border border-border bg-card p-6 space-y-6">
          <div className="space-y-2">
            <h2 className="text-lg font-bold">
              PR 审核阶段：候选筛选指令生成器
            </h2>
            <p className="text-sm text-muted-foreground">
              每日自动抓取生成的 Pull Request 报告表格第一列都会列出每款新软件的{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                ID
              </code>
              。针对 PR 中的多款新增候选软件，你只需填写想保留（或想剔除）的软件
              ID，将指令直接回复到 PR 评论区，GitHub Actions
              机器人会自动清理 JSON、拉黑未入选项目并回复确认。
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPrMode("keep")}
              className={cn(
                "rounded-xl border p-4 text-left transition-all",
                prMode === "keep"
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:bg-muted/40"
              )}
            >
              <p className="font-semibold text-sm">
                模式一：仅保留选中的软件（`/keep`）
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                输入你想留下的软件 ID（支持任意数量），本次 PR 里其余未入选的新软件将自动删除并加入黑名单（不影响已发布的旧榜单）。
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPrMode("reject")}
              className={cn(
                "rounded-xl border p-4 text-left transition-all",
                prMode === "reject"
                  ? "border-rose-500 bg-rose-500/5 ring-1 ring-rose-500"
                  : "border-border hover:bg-muted/40"
              )}
            >
              <p className="font-semibold text-sm">
                模式二：指定删掉不想要的软件（`/reject`）
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                输入你想剔除的软件 ID（支持任意数量），机器人会精准将它们移出本 PR 并加入黑名单，保留其他新增项。
              </p>
            </button>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="pr-ids-input"
              className="block text-xs font-medium text-muted-foreground"
            >
              {prMode === "keep"
                ? "输入要保留的软件 ID 或仓库名（空格或逗号分隔）："
                : "输入要剔除拉黑的软件 ID 或仓库名（空格或逗号分隔）："}
            </label>
            <input
              id="pr-ids-input"
              type="text"
              value={prInputIds}
              onChange={(e) => setPrInputIds(e.target.value)}
              placeholder="例如: cherry-studio, local-send, oink"
              className="h-10 w-full rounded-xl border border-input bg-background px-3.5 text-sm font-mono focus:border-primary focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                生成的 PR 评论区指令：
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => copyText(generatedPrCommand, "pr-cmd")}
                className="h-7 text-xs"
              >
                {copiedKey === "pr-cmd" ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>{copiedKey === "pr-cmd" ? "已复制" : "复制指令"}</span>
              </Button>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-background p-3 font-mono text-sm text-foreground">
              {generatedPrCommand}
            </pre>
          </div>
        </section>
      )}

      {/* Tab 3: 黑名单 */}
      {activeTab === "blacklist" && (
        <section className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">黑名单防复发说明</p>
              <p className="mt-0.5 opacity-90">
                所有通过{" "}
                <code className="font-mono">/reject</code>、
                <code className="font-mono">/keep</code>、GitHub Actions
                下架或本地 CLI 移除的仓库都会保存在{" "}
                <code className="font-mono">data/rejected.json</code>
                ，抓榜脚本会自动跳过它们。如需恢复抓取，可在本地运行{" "}
                <code className="font-mono">
                  npx tsx scripts/moderate-software.ts unblock owner/repo
                </code>
                。
              </p>
            </div>
          </div>

          {rejected.items.length > 0 ? (
            <div className="divide-y divide-border/70 rounded-xl border border-border">
              {rejected.items.map((entry) => (
                <div
                  key={entry.repo}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {entry.name || entry.repo}{" "}
                      {entry.id && (
                        <code className="ml-1 rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                          {entry.id}
                        </code>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {entry.repo} · {entry.reason || "已拉黑"}
                    </p>
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {entry.rejectedAt}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
              当前黑名单为空，尚未下架或剔除任何仓库
            </div>
          )}
        </section>
      )}
    </div>
  );
}
