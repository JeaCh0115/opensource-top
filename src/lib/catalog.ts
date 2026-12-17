import fs from "node:fs";
import path from "node:path";
import {
  RejectedCatalogSchema,
  SoftwareCatalogSchema,
  type RejectedCatalog,
  type SoftwareCatalog,
  type SoftwareItem,
} from "./schema";

const CATALOG_PATH = path.join(process.cwd(), "data", "software.json");
const REJECTED_PATH = path.join(process.cwd(), "data", "rejected.json");

export function getCatalog(): SoftwareCatalog {
  const raw = fs.readFileSync(CATALOG_PATH, "utf-8");
  const parsed = JSON.parse(raw);
  return SoftwareCatalogSchema.parse(parsed);
}

export function getRejectedCatalog(): RejectedCatalog {
  if (!fs.existsSync(REJECTED_PATH)) {
    return {
      meta: { updatedAt: "", totalCount: 0 },
      items: [],
    };
  }
  const raw = fs.readFileSync(REJECTED_PATH, "utf-8");
  return RejectedCatalogSchema.parse(JSON.parse(raw));
}

export function getAllSoftware(): SoftwareItem[] {
  return getCatalog().items;
}

export function getTopSoftware(): SoftwareItem[] {
  return getAllSoftware().filter((item) => item.tier !== "niche");
}

export function getNicheSoftware(): SoftwareItem[] {
  return getAllSoftware().filter((item) => item.tier === "niche");
}

export function getSoftwareById(id: string): SoftwareItem | undefined {
  return getAllSoftware().find((item) => item.id === id);
}

export function getRelatedSoftware(
  current: SoftwareItem,
  limit = 3
): SoftwareItem[] {
  const all = getAllSoftware().filter(
    (item) => item.id !== current.id && item.category === current.category
  );
  // 同榜单层级优先推荐
  return all
    .sort((a, b) => {
      const sameTierA = a.tier === current.tier ? 1 : 0;
      const sameTierB = b.tier === current.tier ? 1 : 0;
      if (sameTierB !== sameTierA) return sameTierB - sameTierA;
      return b.stars - a.stars;
    })
    .slice(0, limit);
}
