import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type {
  NicheSortOption,
  RankingPeriod,
  SoftwareItem,
} from "./schema";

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
 * 将 ISO 时间字符串格式化为北京时间（UTC+8）精确到时分秒的 YYYY-MM-DD HH:mm:ss
 */
export function formatDateTime(dateStr: string): string {
  const timestamp = Date.parse(dateStr);
  if (Number.isNaN(timestamp)) {
    return dateStr.slice(0, 19).replace("T", " ");
  }
  const beijing = new Date(timestamp + 8 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = beijing.getUTCFullYear();
  const mm = pad(beijing.getUTCMonth() + 1);
  const dd = pad(beijing.getUTCDate());
  const hh = pad(beijing.getUTCHours());
  const mi = pad(beijing.getUTCMinutes());
  const ss = pad(beijing.getUTCSeconds());
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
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
        if (b.trending.dailyStars !== a.trending.dailyStars) {
          return b.trending.dailyStars - a.trending.dailyStars;
        }
        const rankA = a.trending.dailyRank ?? Number.MAX_SAFE_INTEGER;
        const rankB = b.trending.dailyRank ?? Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) return rankA - rankB;
        return b.stars - a.stars;
      });
    case "weekly":
      return cloned.sort((a, b) => {
        if (b.trending.weeklyStars !== a.trending.weeklyStars) {
          return b.trending.weeklyStars - a.trending.weeklyStars;
        }
        const rankA = a.trending.weeklyRank ?? Number.MAX_SAFE_INTEGER;
        const rankB = b.trending.weeklyRank ?? Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) return rankA - rankB;
        return b.stars - a.stars;
      });
    case "monthly":
      return cloned.sort((a, b) => {
        if (b.trending.monthlyStars !== a.trending.monthlyStars) {
          return b.trending.monthlyStars - a.trending.monthlyStars;
        }
        const rankA = a.trending.monthlyRank ?? Number.MAX_SAFE_INTEGER;
        const rankB = b.trending.monthlyRank ?? Number.MAX_SAFE_INTEGER;
        if (rankA !== rankB) return rankA - rankB;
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

/**
 * 计算小众榜宝藏综合分（0 ~ 100）：让低星但高实用、近期活跃的工具也能排到前面
 */
export function computeGemScore(params: {
  utilityScore: number;
  stars: number;
  updatedAt: string;
  hnPoints?: number;
  dailyStars?: number;
}): number {
  const { utilityScore, stars, updatedAt, hnPoints = 0, dailyStars = 0 } = params;
  const inactiveDays = Math.max(
    0,
    (Date.now() - new Date(updatedAt).getTime()) / (1000 * 60 * 60 * 24)
  );
  // 近期维护活跃度（0 ~ 25分）
  const activityScore =
    inactiveDays <= 7
      ? 25
      : inactiveDays <= 30
        ? 21
        : inactiveDays <= 90
          ? 14
          : 6;

  // AI 垂直痛点实用度（占 55 分）
  const clampedUtility = Math.max(0, Math.min(100, utilityScore));
  const utilityPart = (clampedUtility / 100) * 55;

  // 社区与黑马增速信号（占 20 分，对数平滑避免 4900 星压死 200 星）
  const starSignal = Math.min(10, (Math.log10(Math.max(stars, 50)) - 1.7) * 5);
  const momentumSignal = Math.min(
    10,
    hnPoints > 0 ? Math.log10(hnPoints + 1) * 4.5 : Math.log10(dailyStars + 1) * 4
  );

  return Math.min(
    100,
    Math.round((utilityPart + activityScore + Math.max(0, starSignal) + momentumSignal) * 10) / 10
  );
}

/**
 * 对小众榜软件进行排序
 */
export function sortNicheItems(
  items: SoftwareItem[],
  sortBy: NicheSortOption
): SoftwareItem[] {
  const cloned = [...items];
  switch (sortBy) {
    case "recent":
      return cloned.sort((a, b) => {
        if (b.updatedAt !== a.updatedAt) {
          return b.updatedAt.localeCompare(a.updatedAt);
        }
        return (b.niche?.gemScore ?? 0) - (a.niche?.gemScore ?? 0);
      });
    case "stars":
      return cloned.sort((a, b) => {
        const scoreA = a.stars + (a.niche?.hnPoints ?? 0) * 5;
        const scoreB = b.stars + (b.niche?.hnPoints ?? 0) * 5;
        return scoreB - scoreA;
      });
    case "gem":
    default:
      return cloned.sort((a, b) => {
        const ga = a.niche?.gemScore ?? 0;
        const gb = b.niche?.gemScore ?? 0;
        if (gb !== ga) return gb - ga;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }
}
