import Link from "next/link";
import { Sparkles, Flame } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";

interface SiteHeaderProps {
  totalCount?: number;
  lastSyncedAt?: string;
}

export function SiteHeader({ totalCount, lastSyncedAt }: SiteHeaderProps) {
  const formattedDateTime = lastSyncedAt ? formatDateTime(lastSyncedAt) : null;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Flame className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-bold tracking-tight">
              开源软件 TOP 榜
            </span>
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              Open-Source App Discovery
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          {totalCount !== undefined && (
            <div className="hidden items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs text-muted-foreground md:flex">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>已收录 {totalCount} 款开箱即用开源应用</span>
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
