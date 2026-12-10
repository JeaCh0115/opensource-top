"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Gem } from "lucide-react";
import { cn } from "@/lib/utils";

interface NavLinksProps {
  topCount?: number;
  nicheCount?: number;
}

export function NavLinks({ topCount, nicheCount }: NavLinksProps) {
  const pathname = usePathname() || "/";
  const isNiche = pathname.startsWith("/niche");
  const isTop = !isNiche && !pathname.startsWith("/apps");

  return (
    <nav
      aria-label="主榜单切换"
      className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/50 p-1"
    >
      <Link
        href="/"
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-all sm:px-3",
          isTop
            ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Flame className="h-3.5 w-3.5 text-primary" />
        <span>TOP 榜</span>
        {topCount !== undefined && topCount > 0 && (
          <span className="hidden rounded-full bg-primary/15 px-1.5 py-0.2 text-[10px] font-semibold text-primary sm:inline">
            {topCount}
          </span>
        )}
      </Link>

      <Link
        href="/niche/"
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-all sm:px-3",
          isNiche
            ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        <Gem className="h-3.5 w-3.5 text-violet-500" />
        <span>小众宝藏榜</span>
        {nicheCount !== undefined && nicheCount > 0 && (
          <span className="hidden rounded-full bg-violet-500/15 px-1.5 py-0.2 text-[10px] font-semibold text-violet-600 dark:text-violet-300 sm:inline">
            {nicheCount}
          </span>
        )}
      </Link>
    </nav>
  );
}
