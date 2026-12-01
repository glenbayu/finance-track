import {
  BarChart3,
  Ellipsis,
  Home,
  Plus,
  ReceiptText,
  Repeat,
  Settings,
  Tags,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type AppNavKey =
  | "dashboard"
  | "transactions"
  | "reports"
  | "budgets"
  | "categories"
  | "wallets"
  | "recurring"
  | "settings"
  | "add"
  | "more";

type DesktopNavItem = {
  key: AppNavKey;
  label: string;
  path: string;
  icon: LucideIcon;
};

type MobileDockItem = DesktopNavItem & {
  primary: boolean;
  activeWhen: AppNavKey[];
};

export const desktopNavPrimaryItems: DesktopNavItem[] = [
  { key: "dashboard", label: "Ringkasan", path: "/", icon: Home },
  { key: "transactions", label: "Transaksi", path: "/transactions", icon: ReceiptText },
  { key: "reports", label: "Laporan", path: "/reports", icon: BarChart3 },
];

export const desktopNavManageItems: DesktopNavItem[] = [
  { key: "budgets", label: "Anggaran", path: "/budgets", icon: Target },
  { key: "categories", label: "Kategori", path: "/categories", icon: Tags },
  { key: "wallets", label: "Dompet", path: "/wallets", icon: Wallet },
  { key: "recurring", label: "Rutin", path: "/recurring", icon: Repeat },
];

export const desktopNavMainItems: DesktopNavItem[] = [
  ...desktopNavPrimaryItems,
  ...desktopNavManageItems,
];

export const desktopNavBottomItems: DesktopNavItem[] = [
  { key: "settings", label: "Profil & pengaturan", path: "/settings", icon: Settings },
];

export const mobileDockItems: MobileDockItem[] = [
  {
    key: "dashboard",
    label: "Ringkasan",
    path: "/",
    icon: Home,
    primary: false,
    activeWhen: ["dashboard"],
  },
  {
    key: "transactions",
    label: "Transaksi",
    path: "/transactions",
    icon: ReceiptText,
    primary: false,
    activeWhen: ["transactions"],
  },
  {
    key: "add",
    label: "Tambah",
    path: "/transactions/new",
    icon: Plus,
    primary: true,
    activeWhen: ["add"],
  },
  {
    key: "reports",
    label: "Laporan",
    path: "/reports",
    icon: BarChart3,
    primary: false,
    activeWhen: ["reports"],
  },
  {
    key: "more",
    label: "Lainnya",
    path: "/more",
    icon: Ellipsis,
    primary: false,
    activeWhen: ["more", "settings", "budgets", "categories", "wallets", "recurring"],
  },
];

export function withMonth(path: string, month?: string) {
  if (!month) return path;
  if (path === "/" || path === "/transactions" || path === "/reports" || path === "/budgets" || path === "/wallets") {
    return `${path}?month=${encodeURIComponent(month)}`;
  }
  return path;
}

export function getActiveNavFromPathname(pathname: string | null) {
  if (!pathname) return null;
  if (pathname === "/") return "dashboard";
  if (pathname === "/transactions/new") return "add";
  if (pathname.startsWith("/transactions")) return "transactions";
  if (pathname.startsWith("/reports")) return "reports";
  if (pathname.startsWith("/budgets")) return "budgets";
  if (pathname.startsWith("/categories")) return "categories";
  if (pathname.startsWith("/wallets")) return "wallets";
  if (pathname.startsWith("/recurring")) return "recurring";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/more")) return "more";
  return null;
}
