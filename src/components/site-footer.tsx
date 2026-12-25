import Link from "next/link";
import { ExternalLink } from "lucide-react";

export function SiteFooter() {
  const githubRepo =
    process.env.NEXT_PUBLIC_GITHUB_REPO || "JeaCh0115/opensource-top";
  const repoUrl = `https://github.com/${githubRepo}`;

  return (
    <footer className="mt-16 border-t border-border/70 bg-muted/25 py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-center text-xs text-muted-foreground sm:flex-row sm:px-6 sm:text-left">
        <div>
          <p className="font-medium text-foreground/80">
            开源软件 TOP 榜 · Open-Source App Discovery
          </p>
          <p className="mt-1">
            聚焦可直接安装、部署或使用的优质开源应用，所有榜单由 GitHub 客观数据驱动并经人工 PR 严选入库。
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <span>日/周/月榜映射 GitHub Trending</span>
          <span>·</span>
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-foreground/80 underline-offset-4 transition-colors hover:text-primary hover:underline"
          >
            <span>项目开源地址 (GitHub)</span>
            <ExternalLink className="h-3 w-3 opacity-70" />
          </a>
          <span>·</span>
          <Link
            href="/manage/"
            className="font-medium text-foreground/80 underline-offset-4 transition-colors hover:text-primary hover:underline"
          >
            下架与审核管理
          </Link>
        </div>
      </div>
    </footer>
  );
}
