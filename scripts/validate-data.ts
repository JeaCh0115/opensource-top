import fs from "node:fs";
import path from "node:path";
import {
  RejectedCatalogSchema,
  SoftwareCatalogSchema,
} from "../src/lib/schema";

const CATALOG_PATH = path.join(process.cwd(), "data", "software.json");
const REJECTED_PATH = path.join(process.cwd(), "data", "rejected.json");

function main() {
  if (!fs.existsSync(CATALOG_PATH)) {
    console.error(`找不到数据文件: ${CATALOG_PATH}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(CATALOG_PATH, "utf-8");
  const json = JSON.parse(raw);
  const parsed = SoftwareCatalogSchema.parse(json);

  const ids = new Set<string>();
  const repos = new Set<string>();

  for (const item of parsed.items) {
    if (ids.has(item.id)) {
      throw new Error(`发现重复的软件 ID: ${item.id}`);
    }
    ids.add(item.id);

    const normalizedRepo = item.repo.toLowerCase();
    if (repos.has(normalizedRepo)) {
      throw new Error(`发现重复的开源仓库: ${item.repo}`);
    }
    repos.add(normalizedRepo);
  }

  if (parsed.meta.totalCount !== parsed.items.length) {
    throw new Error(
      `meta.totalCount (${parsed.meta.totalCount}) 与实际条目数 (${parsed.items.length}) 不一致`
    );
  }

  if (fs.existsSync(REJECTED_PATH)) {
    const rawRejected = fs.readFileSync(REJECTED_PATH, "utf-8");
    const parsedRejected = RejectedCatalogSchema.parse(JSON.parse(rawRejected));
    if (parsedRejected.meta.totalCount !== parsedRejected.items.length) {
      throw new Error(
        `rejected.json meta.totalCount (${parsedRejected.meta.totalCount}) 与实际条目数 (${parsedRejected.items.length}) 不一致`
      );
    }
  }

  console.log(
    `校验通过！共 ${parsed.items.length} 款开源软件，所有字段均符合 Zod Schema。`
  );
}

main();
