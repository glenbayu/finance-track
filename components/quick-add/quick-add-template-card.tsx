"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import CurrencyAmount from "@/components/ui/currency-amount";
import TemplateIcon from "@/components/quick-add/template-icon";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { formatTemplateTypeLabel, type QuickAddTemplate } from "@/lib/transactions/quick-add";

type QuickAddTemplateCardProps = {
  template: QuickAddTemplate;
  variant?: "compact" | "default" | "detail";
  onSelect?: (template: QuickAddTemplate) => void;
  className?: string;
};

export default function QuickAddTemplateCard({
  template,
  variant = "default",
  onSelect,
  className = "",
}: QuickAddTemplateCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isCompact = variant === "compact";
  const href = `/transactions/new?templateId=${encodeURIComponent(template.id)}`;
  
  const handleSelect = () => {
    if (onSelect) {
      onSelect(template);
      return;
    }

    startTransition(() => {
      router.push(href);
    });
  };

  const cardClassName = `soft-inset relative min-w-0 overflow-hidden transition-colors duration-150 hover:bg-[var(--lk-surface-hover)] active:scale-[0.98] ${
    isPending ? "ring-1 ring-[var(--lk-primary)]" : ""
  } ${
    isCompact ? "h-[84px] p-3" : "p-3.5"
  } ${className}`.trim();

  const content = (
    <div className={`flex min-w-0 items-start gap-2 transition-opacity ${isPending ? "opacity-40" : "opacity-100"}`}>
      <TemplateIcon
        icon={template.icon}
        color={template.color}
        size={isCompact ? 14 : 16}
        className={isCompact ? "h-8 w-8 rounded-lg" : ""}
      />
      <div className="min-w-0 w-full">
        <p className={`truncate font-medium ${isCompact ? "text-[13px]" : "text-sm"}`} style={{ color: "var(--lk-text)" }}>
          {template.name}
        </p>
        {isCompact ? (
          <>
            <p className="mt-0.5 hidden truncate text-xs sm:block" style={{ color: "var(--lk-text-faint)" }}>
              {template.category_name ?? "Tanpa kategori"}
            </p>
            <p className="mt-0.5 hidden truncate text-xs sm:block" style={{ color: "var(--lk-text-faint)" }}>
              {formatTemplateTypeLabel(template.type)}
            </p>
          </>
        ) : (
          <p className="mt-0.5 truncate text-xs" style={{ color: "var(--lk-text-faint)" }}>
            {template.category_name ?? "Tanpa kategori"} · {formatTemplateTypeLabel(template.type)}
          </p>
        )}
        {!isCompact && template.note ? (
          <p className="mt-0.5 truncate text-xs" style={{ color: "var(--lk-text-faint)" }}>
            {template.note}
          </p>
        ) : null}
        {template.amount ? (
          <p className={`mt-1 block max-w-full truncate leading-tight ${isCompact ? "text-[13px]" : "text-sm"}`} style={{ color: "var(--lk-text)" }}>
            <CurrencyAmount amountIDR={template.amount} compact={isCompact} />
          </p>
        ) : null}
      </div>
    </div>
  );

  return (
    <button
      type="button"
      onClick={handleSelect}
      disabled={isPending}
      className={`${cardClassName} w-full text-left cursor-pointer`}
      aria-busy={isPending}
    >
      {content}
      {isPending && (
        <div className="absolute inset-0 flex items-center justify-center" style={{ backgroundColor: "var(--lk-surface-raised)" }}>
          <LoadingSpinner size={isCompact ? "sm" : "md"} className="text-[var(--lk-primary)]" />
        </div>
      )}
    </button>
  );
}
