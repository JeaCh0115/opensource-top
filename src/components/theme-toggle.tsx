"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

const THEME_OPTIONS = [
  {
    value: "light",
    label: "浅色",
    title: "浅色模式 (Light Mode)",
    icon: Sun,
  },
  {
    value: "dark",
    label: "深色",
    title: "深色模式 (Dark Mode)",
    icon: Moon,
  },
  {
    value: "system",
    label: "自动",
    title: "自动（跟随系统 System）",
    icon: Monitor,
  },
] as const;

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className="inline-flex h-9 items-center rounded-xl border border-border bg-muted/50 p-1 opacity-60"
        aria-label="主题模式切换"
      >
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          return (
            <span
              key={opt.value}
              className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground"
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{opt.label}</span>
            </span>
          );
        })}
      </div>
    );
  }

  const currentTheme = theme || "system";

  return (
    <div
      role="group"
      aria-label="主题模式切换"
      className="inline-flex h-9 items-center rounded-xl border border-border bg-muted/50 p-1"
    >
      {THEME_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const isActive = currentTheme === opt.value;
        const titleText =
          opt.value === "system" && isActive
            ? `${opt.title} - 当前: ${resolvedTheme === "dark" ? "深色" : "浅色"}`
            : opt.title;

        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => setTheme(opt.value)}
            aria-pressed={isActive}
            aria-label={opt.title}
            title={titleText}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-all",
              isActive
                ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
