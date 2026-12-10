import type { Metadata } from "next";
import { getCatalog, getNicheSoftware } from "@/lib/catalog";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { NicheBoard } from "@/components/niche-board";

export const metadata: Metadata = {
  title: "小众宝藏榜 - 低星高质与垂直小而美开源神器",
  description:
    "每日从 GitHub 与 Show HN 挖掘 100~5000 星、近期高活跃维护且解决细分痛点的小而美开源软件。",
};

export default function NichePage() {
  const catalog = getCatalog();
  const nicheItems = getNicheSoftware();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        totalCount={catalog.items.length}
        nicheCount={nicheItems.length}
        lastSyncedAt={catalog.meta.lastSyncedAt}
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <NicheBoard
          items={nicheItems}
          lastSyncedAt={catalog.meta.lastSyncedAt}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
