import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = {
  title: {
    default: "开源软件 TOP 榜 - 发现真正好用、开箱即用的开源应用",
    template: "%s | 开源软件 TOP 榜",
  },
  description:
    "每日同步 GitHub 趋势的开源软件排行榜（日榜、周榜、月榜、年榜、总榜），提供功能介绍、解决痛点、使用文档、开源地址与直达下载入口。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body className="min-h-screen font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
