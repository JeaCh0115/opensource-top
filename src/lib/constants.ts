import type {
  Category,
  NicheDiscoverySource,
  NicheSortOption,
  Platform,
  RankingPeriod,
} from "./schema";

export interface CategoryMeta {
  id: Category;
  label: string;
  englishLabel: string;
  description: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    id: "productivity",
    label: "效率办公",
    englishLabel: "Productivity",
    description: "笔记、知识库、日程、文档协同与个人工作流提效工具",
  },
  {
    id: "ai",
    label: "AI 应用",
    englishLabel: "AI Apps",
    description: "本地大模型客户端、AI 桌面助手、知识库问答与生成工具",
  },
  {
    id: "dev-tools",
    label: "开发辅助",
    englishLabel: "Developer Tools",
    description: "终端增强、API 调试、数据库 GUI 与代码效率工具",
  },
  {
    id: "media",
    label: "音视频媒体",
    englishLabel: "Audio & Video",
    description: "播放器、录屏剪辑、音频处理、流媒体下载与格式转换",
  },
  {
    id: "design",
    label: "设计创意",
    englishLabel: "Design & Creative",
    description: "矢量绘图、白板原型、图像编辑与 3D 建模应用",
  },
  {
    id: "system",
    label: "系统工具",
    englishLabel: "System Utilities",
    description: "桌面美化、窗口管理、文件检索、系统监控与清理工具",
  },
  {
    id: "self-hosted",
    label: "自托管服务",
    englishLabel: "Self-Hosted",
    description: "可 Docker 一键部署的私人网盘、相册、看板与家庭服务器",
  },
  {
    id: "security",
    label: "隐私安全",
    englishLabel: "Privacy & Security",
    description: "密码管理器、双重验证、文件加密与广告拦截工具",
  },
  {
    id: "network",
    label: "网络通信",
    englishLabel: "Network & Comm",
    description: "远程桌面、内网穿透、局域网互传与自建即时通讯",
  },
];

export const CATEGORY_MAP: Record<Category, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<Category, CategoryMeta>;

export const PLATFORMS: Platform[] = [
  "Windows",
  "macOS",
  "Linux",
  "Web",
  "Docker",
  "CLI",
  "Android",
  "iOS",
];

export interface RankingPeriodMeta {
  id: RankingPeriod;
  label: string;
  englishLabel: string;
  subtitle: string;
}

export const RANKING_PERIODS: RankingPeriodMeta[] = [
  {
    id: "daily",
    label: "日榜",
    englishLabel: "Daily",
    subtitle: "今日 GitHub Trending 增星榜",
  },
  {
    id: "weekly",
    label: "周榜",
    englishLabel: "Weekly",
    subtitle: "近 7 天 GitHub Trending 增星榜",
  },
  {
    id: "monthly",
    label: "月榜",
    englishLabel: "Monthly",
    subtitle: "近 30 天 GitHub 增星榜",
  },
  {
    id: "yearly",
    label: "年榜",
    englishLabel: "Yearly",
    subtitle: "近一年活跃度综合热度榜",
  },
  {
    id: "all-time",
    label: "总榜",
    englishLabel: "All-Time",
    subtitle: "历史累计 GitHub Stars 总榜",
  },
];

export const NICHE_GRADUATION_STARS = 5000;

export const NICHE_SOURCE_LABELS: Record<NicheDiscoverySource, string> = {
  "show-hn": "Show HN 极客新品",
  "github-search": "GitHub 黑马挖掘",
  curated: "编辑精选宝藏",
};

export const NICHE_SORT_OPTIONS: Array<{
  id: NicheSortOption;
  label: string;
  englishLabel: string;
  subtitle: string;
}> = [
  {
    id: "gem",
    label: "宝藏综合榜",
    englishLabel: "Gem Score",
    subtitle: "综合实用度、活跃度与社区信号",
  },
  {
    id: "recent",
    label: "近期最活跃",
    englishLabel: "Recent",
    subtitle: "按最近提交维护时间倒序",
  },
  {
    id: "stars",
    label: "小众人气榜",
    englishLabel: "Stars",
    subtitle: "5,000 星以内人气与 HN 热度",
  },
];
