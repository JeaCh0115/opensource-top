import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { RankingPeriod, SoftwareItem } from "./schema";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * 格式化数字为紧凑的千分位/万分位展示（如 12.4k）
 */
export function formatCompactNumber(num: number): string {
  if (num >= 100000) {
    return `${(num / 1000).toFixed(0)}k`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(num);
}

/**
 * 格式化日期字符串为 YYYY-MM-DD
 */
export function formatDate(dateStr: string): string {
  return dateStr.slice(0, 10);
}

/**
 * 按指定榜单周期对软件进行排序
 */
export function sortByPeriod(
  items: SoftwareItem[],
  period: RankingPeriod
): SoftwareItem[] {
  const cloned = [...items];

  switch (period) {
    case "daily":
      return cloned.sort((a, b) => {
        const rankA = a.trending.dailyRank ?? Number.MAX_SAFE_INTEGER;
        const rankB = b.trending.dailyRank ?? Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) return rankA - rankB;
        if (b.trending.dailyStars !== a.trending.dailyStars) {
          return b.trending.dailyStars - a.trending.dailyStars;
        }
        return b.stars - a.stars;
      });
    case "weekly":
      return cloned.sort((a, b) => {
        const rankA = a.trending.weeklyRank ?? Number.MAX_SAFE_INTEGER;
        const rankB = b.trending.weeklyRank ?? Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) return rankA - rankB;
        if (b.trending.weeklyStars !== a.trending.weeklyStars) {
          return b.trending.weeklyStars - a.trending.weeklyStars;
        }
        return b.stars - a.stars;
      });
    case "monthly":
      return cloned.sort((a, b) => {
        const rankA = a.trending.monthlyRank ?? Number.MAX_SAFE_INTEGER;
        const rankB = b.trending.monthlyRank ?? Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) return rankA - rankB;
        if (b.trending.monthlyStars !== a.trending.monthlyStars) {
          return b.trending.monthlyStars - a.trending.monthlyStars;
        }
        return b.stars - a.stars;
      });
    case "yearly":
      return cloned.sort((a, b) => {
        if (b.trending.yearlyScore !== a.trending.yearlyScore) {
          return b.trending.yearlyScore - a.trending.yearlyScore;
        }
        return b.stars - a.stars;
      });
    case "all-time":
    default:
      return cloned.sort((a, b) => b.stars - a.stars);
  }
}

/**
 * 获取当前榜单下的增长徽章文本
 */
export function getPeriodDeltaBadge(
  item: SoftwareItem,
  period: RankingPeriod
): { label: string; value: number } {
  switch (period) {
    case "daily":
      return { label: "今日", value: item.trending.dailyStars };
    case "weekly":
      return { label: "本周", value: item.trending.weeklyStars };
    case "monthly":
      return { label: "本月", value: item.trending.monthlyStars };
    case "yearly":
      return { label: "年度热度", value: Math.round(item.trending.yearlyScore) };
    case "all-time":
    default:
      return { label: "总 Stars", value: item.stars };
  }
}
