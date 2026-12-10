import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 text-center">
        <p className="text-5xl font-extrabold text-primary">404</p>
        <h1 className="mt-4 text-xl font-bold">未找到该开源软件页面</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          该软件可能尚未通过审核收录，或访问地址有误。
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
        >
          <ArrowLeft className="h-4 w-4" />
          返回榜单首页
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
