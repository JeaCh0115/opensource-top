import { getCatalog, getNicheSoftware, getTopSoftware } from "@/lib/catalog";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { RankingBoard } from "@/components/ranking-board";

export default function HomePage() {
  const catalog = getCatalog();
  const topItems = getTopSoftware();
  const nicheItems = getNicheSoftware();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        totalCount={catalog.items.length}
        nicheCount={nicheItems.length}
        lastSyncedAt={catalog.meta.lastSyncedAt}
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <RankingBoard
          items={topItems}
          lastSyncedAt={catalog.meta.lastSyncedAt}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
