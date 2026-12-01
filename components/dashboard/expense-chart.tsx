"use client";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useMaskedAmounts } from "@/components/ui/masked-amount";
import InteractiveDotPanel from "@/components/ui/interactive-dot-panel";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useMemo } from "react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { summarizeCategories } from "@/lib/ui/presentation";
import ChartBox from "@/components/ui/chart-box";
type ExpenseChartItem = {
  name: string;
  value: number;
};

type ExpenseChartProps = {
  data: ExpenseChartItem[];
};

// Ledger palette — the one multi-hue moment in the app
const SLICE_COLORS = [
  "var(--lk-chart-1)",
  "var(--lk-chart-2)",
  "var(--lk-chart-3)",
  "var(--lk-chart-4)",
  "var(--lk-chart-5)",
  "var(--lk-chart-6)",
];
const OTHER_COLOR = "var(--lk-text-faint)";

const MAX_CATEGORIES = 6;

function sliceColor(index: number) {
  return index < SLICE_COLORS.length ? SLICE_COLORS[index] : OTHER_COLOR;
}

function ChartTooltip({
  active,
  payload,
  totalExpense,
  isHidden,
  formatFromIDR,
}: {
  active?: boolean;
  payload?: readonly { payload?: ExpenseChartItem }[];
  totalExpense: number;
  isHidden: boolean;
  formatFromIDR: (value: number) => string;
}) {
  if (!active || !payload?.length) return null;

  const point = payload[0]?.payload as ExpenseChartItem | undefined;
  if (!point) return null;

  const percentage =
    totalExpense > 0 ? Math.round((point.value / totalExpense) * 100) : 0;

  return (
    <div
      className="rounded-lg px-3 py-2"
      style={{
        backgroundColor: "var(--lk-surface)",
        border: "1px solid var(--lk-border-strong)",
        borderRadius: "8px",
      }}
    >
      <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>{point.name}</p>
      <p className="mt-0.5 text-sm figure" style={{ color: "var(--lk-text)" }}>{isHidden ? "******" : formatFromIDR(point.value)}</p>
      <p className="mt-1 text-xs" style={{ color: "var(--lk-text-faint)" }}>
        {percentage}% dari total
      </p>
    </div>
  );
}

export default function ExpenseChart({ data }: ExpenseChartProps) {
  const reducedMotion = useReducedMotion();
  const masked = useMaskedAmounts();
  const isHidden = masked?.isHidden ?? false;
  const { formatFromIDR } = useDisplayCurrency();

  const isAndroid = useMemo(() => {
    if (typeof navigator === "undefined") return false;
    return /android|iphone|ipad|ipod/i.test(navigator.userAgent);
  }, []);

  // Limit to max 6 categories
  const limitedData = useMemo(() => summarizeCategories(data, MAX_CATEGORIES), [data]);
  const totalExpense = useMemo(() => data.reduce((sum, item) => sum + item.value, 0), [data]);
  const breakdown = useMemo(() => limitedData.map((item, index) => ({
    ...item,
    color: sliceColor(index),
    percentage: totalExpense > 0 ? Math.round((item.value / totalExpense) * 100) : 0,
  })), [limitedData, totalExpense]);
  const topCategory = breakdown[0];


  if (!data.length) {
    return (
      <InteractiveDotPanel className="section-card h-full">
        <h2 className="text-base font-medium">Pengeluaran per kategori</h2>
        <p className="mt-3 text-sm" style={{ color: "var(--lk-text-muted)" }}>Belum ada data pengeluaran</p>
      </InteractiveDotPanel>
    );
  }

  return (
    <InteractiveDotPanel className="section-card h-full overflow-hidden">
      <h2 className="text-base font-medium">Pengeluaran per kategori</h2>

      {/* ── MOBILE layout: chart on top, total below chart, then list ── */}
      <div className="mt-4 flex flex-col sm:hidden">
        {/* Donut chart – no centre label on mobile, label is rendered below */}
        <ChartBox
          className="relative mx-auto h-[180px] w-[180px]"
          fallback={<div className="h-[180px] w-[180px] rounded-full animate-pulse" style={{ backgroundColor: "var(--lk-surface-raised)" }} />}
        >
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={160} initialDimension={{ width: 180, height: 180 }}>
            <PieChart accessibilityLayer>
              <Pie
                data={limitedData}
                dataKey="value"
                nameKey="name"
                outerRadius="82%"
                innerRadius="58%"
                paddingAngle={2}
                labelLine={false}
                isAnimationActive={!reducedMotion}
                animationDuration={isAndroid ? 0 : 550}
              >
                {limitedData.map((_, index) => (
                  <Cell
                    key={`cell-mobile-${index}`}
                    fill={sliceColor(index)}
                  />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => (
                  <ChartTooltip
                    active={active}
                    payload={payload as readonly { payload?: ExpenseChartItem }[] | undefined}
                    totalExpense={totalExpense}
                    isHidden={isHidden}
                    formatFromIDR={formatFromIDR}
                  />
                )}
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartBox>

        {/* Total expense label – below chart on mobile */}
        <div className="mt-3 text-center">
          <p className="text-xs" style={{ color: "var(--lk-text-faint)" }}>Total pengeluaran</p>
          <p className="mt-0.5 text-base figure" style={{ color: "var(--lk-text)" }}>
            {isHidden ? "******" : formatFromIDR(totalExpense)}
          </p>
        </div>

        {/* Category breakdown list – scrollable, max 6 */}
        <div className="mt-4 max-h-[320px] space-y-2 overflow-y-auto sm:hidden scroll-optimized pr-0.5">
          {breakdown.map((item) => (
            <div key={item.name} className="soft-inset p-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <p className="break-words text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                    {item.name}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <p className="text-xs figure" style={{ color: "var(--lk-text-muted)" }}>
                    {isHidden ? "***" : formatFromIDR(item.value)}
                  </p>
                  <p className="text-sm figure" style={{ color: "var(--lk-text)" }}>
                    {item.percentage}%
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {topCategory ? (
          <p className="mt-4 pt-1 text-xs" style={{ color: "var(--lk-text-faint)" }}>
            Kategori terbesar bulan ini:{" "}
            <span className="font-medium" style={{ color: "var(--lk-text)" }}>
              {topCategory.name} ({topCategory.percentage}%)
            </span>
          </p>
        ) : null}
      </div>

      {/* ── DESKTOP layout: chart left, list right (original) ── */}
      <div className="mt-4 hidden sm:flex flex-col items-center gap-5">
        <div className="shrink-0 w-[212px]">
          <div className="relative mx-auto h-[212px] w-[212px]">
            <ChartBox
              className="h-full w-full"
              fallback={<div className="mx-auto h-[212px] w-[212px] rounded-full animate-pulse" style={{ backgroundColor: "var(--lk-surface-raised)" }} />}
            >
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={180} initialDimension={{ width: 212, height: 212 }}>
                <PieChart accessibilityLayer>
                  <Pie
                    data={limitedData}
                    dataKey="value"
                    nameKey="name"
                    outerRadius="86%"
                    innerRadius="62%"
                    paddingAngle={2}
                    labelLine={false}
                    isAnimationActive={!reducedMotion}
                    animationDuration={isAndroid ? 0 : 550}
                  >
                    {limitedData.map((_, index) => (
                      <Cell
                        key={`cell-desktop-${index}`}
                        fill={sliceColor(index)}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => (
                      <ChartTooltip
                        active={active}
                        payload={payload as readonly { payload?: ExpenseChartItem }[] | undefined}
                        totalExpense={totalExpense}
                        isHidden={isHidden}
                        formatFromIDR={formatFromIDR}
                      />
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </ChartBox>

            {/* Centre label – generously spaced inside 62% inner ring */}
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <div className="text-center leading-tight px-3 max-w-[122px]">
                <p className="text-[13px] figure truncate" style={{ color: "var(--lk-text)" }}>
                  {isHidden ? "***" : formatFromIDR(totalExpense)}
                </p>
                <p className="mt-0.5 text-xs" style={{ color: "var(--lk-text-faint)" }}>
                  Total
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Legend / Breakdown - fills remaining space, max 6 with scroll */}
        <div className="w-full min-w-0">
          <div className="w-full space-y-1.5 max-h-[340px] overflow-y-auto pr-0.5 scroll-optimized">
            {breakdown.map((item) => (
              <div key={item.name} className="soft-inset !p-2.5">
                <div className="flex items-center justify-between gap-2.5 min-w-0">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate text-[13px] font-medium" style={{ color: "var(--lk-text)" }}>
                      {item.name}
                    </span>
                    <span className="shrink-0 text-xs figure" style={{ color: "var(--lk-text-faint)" }}>
                      · {item.percentage}%
                    </span>
                  </div>
                  <p className="text-[13px] figure font-medium shrink-0 whitespace-nowrap" style={{ color: "var(--lk-text)" }}>
                    {isHidden ? "***" : formatFromIDR(item.value)}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {topCategory ? (
            <p className="mt-4 pt-1 text-xs" style={{ color: "var(--lk-text-faint)" }}>
              Kategori terbesar bulan ini:{" "}
              <span className="font-medium" style={{ color: "var(--lk-text)" }}>
                {topCategory.name} ({topCategory.percentage}%)
              </span>
            </p>
          ) : null}
        </div>
      </div>
    </InteractiveDotPanel>
  );
}
