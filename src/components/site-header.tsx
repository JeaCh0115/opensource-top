import Link from "next/link";
import { Sparkles, Flame } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { NavLinks } from "./nav-links";

interface SiteHeaderProps {
  totalCount?: number;
  topCount?: number;
  nicheCount?: number;
  lastSyncedAt?: string;
}

export function SiteHeader({
  totalCount,
  topCount: topCountProp,
  nicheCount,
  lastSyncedAt,
}: SiteHeaderProps) {
  const formattedDateTime = lastSyncedAt ? formatDateTime(lastSyncedAt) : null;
  const topCount =
    topCountProp ??
    (totalCount !== undefined && nicheCount !== undefined
      ? totalCount - nicheCount
      : undefined);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3 sm:gap-5">
          <Link
            href="/"
            className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Flame className="h-5 w-5" />
            </div>
            <div className="hidden flex-col sm:flex">
              <span className="text-base font-bold tracking-tight">
                开源软件 TOP 榜
              </span>
              <span className="text-[11px] text-muted-foreground">
                Open-Source App Discovery
              </span>
            </div>
          </Link>

          <NavLinks topCount={topCount} nicheCount={nicheCount} />
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {totalCount !== undefined && (
            <div className="hidden items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs text-muted-foreground lg:flex">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>已收录 {totalCount} 款开源应用</span>
              {formattedDateTime && (
                <>
                  <span className="text-border">·</span>
                  <span className="tabular-nums" title="北京时间 (UTC+8)">
                    同步于 {formattedDateTime}
                  </span>
                </>
              )}
            </div>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
