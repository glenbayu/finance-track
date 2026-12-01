import {
  Briefcase,
  Car,
  Coffee,
  Fuel,
  Gamepad2,
  Gift,
  Heart,
  Home,
  MoreHorizontal,
  PiggyBank,
  ReceiptText,
  ShoppingBag,
  Utensils,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { normalizeTemplateColor, normalizeTemplateIcon, type QuickAddTemplateColor } from "@/lib/transactions/quick-add";

const ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  Coffee,
  Fuel,
  Car,
  ShoppingBag,
  ReceiptText,
  Home,
  Heart,
  Gift,
  Gamepad2,
  Briefcase,
  Wallet,
  PiggyBank,
  MoreHorizontal,
};

const COLOR_CLASS_MAP: Record<QuickAddTemplateColor, string> = {
  emerald: "bg-[var(--lk-income-bg)] text-[var(--lk-income)]",
  teal: "bg-[var(--lk-surface-raised)] text-[var(--lk-chart-3)]",
  blue: "bg-[var(--lk-surface-raised)] text-[var(--lk-chart-3)]",
  amber: "bg-[var(--lk-amber-bg)] text-[var(--lk-amber)]",
  rose: "bg-[var(--lk-surface-raised)] text-[var(--lk-chart-2)]",
  violet: "bg-[var(--lk-surface-raised)] text-[var(--lk-chart-5)]",
  slate: "bg-[var(--lk-surface-raised)] text-[var(--lk-text-muted)]",
};

type TemplateIconProps = {
  icon?: string | null;
  color?: string | null;
  className?: string;
  size?: number;
};

export default function TemplateIcon({
  icon,
  color,
  className = "",
  size = 16,
}: TemplateIconProps) {
  const iconName = normalizeTemplateIcon(icon);
  const tone = normalizeTemplateColor(color);
  const Icon = ICON_MAP[iconName] ?? ReceiptText;

  return (
    <span
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${COLOR_CLASS_MAP[tone]} ${className}`}
    >
      <Icon size={size} />
    </span>
  );
}
