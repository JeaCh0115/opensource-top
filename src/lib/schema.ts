import { z } from "zod";

export const CategoryEnum = z.enum([
  "productivity",
  "ai",
  "dev-tools",
  "media",
  "design",
  "system",
  "self-hosted",
  "security",
  "network",
]);

export type Category = z.infer<typeof CategoryEnum>;

export const PlatformEnum = z.enum([
  "Windows",
  "macOS",
  "Linux",
  "Web",
  "Docker",
  "CLI",
  "Android",
  "iOS",
]);

export type Platform = z.infer<typeof PlatformEnum>;

export const RankingPeriodEnum = z.enum([
  "daily",
  "weekly",
  "monthly",
  "yearly",
  "all-time",
]);

export type RankingPeriod = z.infer<typeof RankingPeriodEnum>;

export const SoftwareTierEnum = z.enum(["top", "niche"]);
export type SoftwareTier = z.infer<typeof SoftwareTierEnum>;

export const NicheDiscoverySourceEnum = z.enum([
  "github-search",
  "show-hn",
  "curated",
]);
export type NicheDiscoverySource = z.infer<typeof NicheDiscoverySourceEnum>;

export const NicheSortOptionEnum = z.enum(["gem", "recent", "stars"]);
export type NicheSortOption = z.infer<typeof NicheSortOptionEnum>;

export const NicheMetricsSchema = z.object({
  gemScore: z.number().min(0).max(100).default(75),
  utilityScore: z.number().min(0).max(100).default(80),
  discoverySource: NicheDiscoverySourceEnum.default("curated"),
  hnPoints: z.number().int().min(0).optional(),
  hnUrl: z.string().url().optional(),
  graduatedFromNiche: z.boolean().optional(),
  graduatedAt: z.string().optional(),
});

export type NicheMetrics = z.infer<typeof NicheMetricsSchema>;

export const SoftwareUrlsSchema = z.object({
  repo: z.string().url(),
  download: z.string().url(),
  docs: z.string().url(),
  homepage: z.string().url().optional(),
});

export const TrendingMetricsSchema = z.object({
  dailyStars: z.number().int().min(0).default(0),
  weeklyStars: z.number().int().min(0).default(0),
  monthlyStars: z.number().int().min(0).default(0),
  yearlyScore: z.number().min(0).default(0),
  dailyRank: z.number().int().positive().nullable().optional(),
  weeklyRank: z.number().int().positive().nullable().optional(),
  monthlyRank: z.number().int().positive().nullable().optional(),
});

export const SoftwareItemSchema = z.object({
  id: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, "id 只能包含小写字母、数字和连字符"),
  name: z.string().min(1),
  repo: z
    .string()
    .regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, "必须为 owner/repo 格式"),
  tier: SoftwareTierEnum.default("top"),
  tagline: z.string().min(4).max(120),
  description: z.string().min(20),
  solves: z.array(z.string().min(4)).min(2).max(6),
  category: CategoryEnum,
  tags: z.array(z.string().min(1)).min(1).max(8),
  platforms: z.array(PlatformEnum).min(1),
  alternativeTo: z.array(z.string()).default([]),
  urls: SoftwareUrlsSchema,
  logo: z.string().url(),
  previewImage: z.string().url().optional(),
  license: z.string().min(1),
  language: z.string().min(1),
  latestVersion: z.string().min(1),
  stars: z.number().int().min(0),
  forks: z.number().int().min(0).default(0),
  updatedAt: z.string().min(10),
  createdAt: z.string().min(10),
  trending: TrendingMetricsSchema,
  niche: NicheMetricsSchema.optional(),
});

export type SoftwareItem = z.infer<typeof SoftwareItemSchema>;

export const SoftwareCatalogSchema = z.object({
  meta: z.object({
    lastSyncedAt: z.string(),
    totalCount: z.number().int().min(0),
    sources: z.array(z.string()),
  }),
  items: z.array(SoftwareItemSchema),
});

export type SoftwareCatalog = z.infer<typeof SoftwareCatalogSchema>;

export const RejectedRepoEntrySchema = z.object({
  repo: z
    .string()
    .regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/, "必须为 owner/repo 格式"),
  id: z.string().optional(),
  name: z.string().optional(),
  reason: z.string().optional(),
  rejectedAt: z.string().min(10),
});

export type RejectedRepoEntry = z.infer<typeof RejectedRepoEntrySchema>;

export const RejectedCatalogSchema = z.object({
  meta: z.object({
    updatedAt: z.string(),
    totalCount: z.number().int().min(0),
  }),
  items: z.array(RejectedRepoEntrySchema),
});

export type RejectedCatalog = z.infer<typeof RejectedCatalogSchema>;
