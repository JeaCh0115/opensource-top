import type { Metadata } from "next";
import {
  getCatalog,
  getNicheSoftware,
  getRejectedCatalog,
} from "@/lib/catalog";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ManageBoard } from "@/components/manage-board";

export const metadata: Metadata = {
  title: "下架与审核管理",
  description:
    "批量勾选已发布软件生成下架指令，快速生成 PR 审核阶段 /keep 与 /reject 筛选指令并查看黑名单。",
};

export default function ManagePage() {
  const catalog = getCatalog();
  const nicheItems = getNicheSoftware();
  const rejected = getRejectedCatalog();
  const githubRepo =
    process.env.NEXT_PUBLIC_GITHUB_REPO || "JeaCh0115/opensource-top";

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        totalCount={catalog.items.length}
        nicheCount={nicheItems.length}
        lastSyncedAt={catalog.meta.lastSyncedAt}
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <ManageBoard
          items={catalog.items}
          rejected={rejected}
          githubRepo={githubRepo}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
