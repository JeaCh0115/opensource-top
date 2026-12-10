import fs from "node:fs";
import path from "node:path";
import {
  SoftwareCatalogSchema,
  type SoftwareCatalog,
  type SoftwareItem,
} from "./schema";

const CATALOG_PATH = path.join(process.cwd(), "data", "software.json");

export function getCatalog(): SoftwareCatalog {
  const raw = fs.readFileSync(CATALOG_PATH, "utf-8");
  const parsed = JSON.parse(raw);
  return SoftwareCatalogSchema.parse(parsed);
}

export function getAllSoftware(): SoftwareItem[] {
  return getCatalog().items;
}

export function getSoftwareById(id: string): SoftwareItem | undefined {
  return getAllSoftware().find((item) => item.id === id);
}

export function getRelatedSoftware(
  current: SoftwareItem,
  limit = 4
): SoftwareItem[] {
  return getAllSoftware()
    .filter((item) => item.id !== current.id && item.category === current.category)
    .sort((a, b) => b.stars - a.stars)
    .slice(0, limit);
}
