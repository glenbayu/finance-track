"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { convertFromIDR, formatCurrency, getCurrencySymbol } from "@/lib/utils/currency";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import type { CategoryForecastResult } from "@/lib/reports/forecast";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import CurrencyAmount from "@/components/ui/currency-amount";
import ChartBox from "@/components/ui/chart-box";
import styles from "./reports-charts.module.css";

export type ReportsTrendItem = {
  month: string;
  income: number;
  expense: number;
  cashflow: number;
};

type ReportsChartsProps = {
  trendData: ReportsTrendItem[];
  forecastCategoryData: CategoryForecastResult[];
  trendMonths: number;
};

function compactCurrency(value: number) {
  return new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function shortMonthLabel(label: string) {
  const parts = label.trim().split(/\s+/);
  const monthRaw = parts[0] ?? "";
  return monthRaw.length > 3 ? monthRaw.slice(0, 3) : monthRaw;
}

function compactValue(value: number, currencySymbol: string) {
  const formatted = new Intl.NumberFormat("id-ID", {
    notation: "compact",
    compactDisplay: "short",
    maximumFractionDigits: 1,
  })
    .format(value)
    .replace(/\s+/g, "");
  return `${currencySymbol}${formatted}`;
}

type TrendTooltipEntry = {
  dataKey?: string | number;
  name?: string | number;
  value?: number | string | null;
  color?: string;
};

type TrendTooltipProps = {
  active?: boolean;
  payload?: TrendTooltipEntry[];
  label?: string | number;
  coordinate?: {
    x?: number;
    y?: number;
  };
  viewBox?: {
    width?: number;
    height?: number;
  };
  currencySymbol: string;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function CustomTooltip({
  active,
  payload,
  label,
  coordinate,
  viewBox,
  currencySymbol,
}: TrendTooltipProps) {
  if (!active || !payload?.length) return null;

  const chartWidth = Number(viewBox?.width ?? 240);
  const chartHeight = Number(viewBox?.height ?? 280);
  const pointX = Number(coordinate?.x ?? chartWidth / 2);
  const pointY = Number(coordinate?.y ?? chartHeight / 2);
  const tooltipWidth = Math.min(220, Math.max(188, chartWidth - 16));
  const tooltipHeight = Math.min(104, Math.max(82, 46 + payload.length * 24));
  const gap = 12;
  const padding = 8;

  const canPlaceRight = pointX + gap + tooltipWidth <= chartWidth - padding;
  const canPlaceLeft = pointX - gap - tooltipWidth >= padding;
  const canPlaceAbove = pointY - gap - tooltipHeight >= padding;
  const canPlaceBelow = pointY + gap + tooltipHeight <= chartHeight - padding;

  const left = clamp(
    canPlaceRight
      ? pointX + gap
      : canPlaceLeft
        ? pointX - tooltipWidth - gap
        : pointX - tooltipWidth / 2,
    padding,
    Math.max(padding, chartWidth - tooltipWidth - padding),
  );

  const top = clamp(
    canPlaceAbove
      ? pointY - tooltipHeight - gap
      : canPlaceBelow
        ? pointY + gap
        : padding,
    padding,
    Math.max(padding, chartHeight - tooltipHeight - padding),
  );

  return (
    <div
      style={{
        left,
        top,
        width: tooltipWidth,
        minHeight: tooltipHeight,
        borderRadius: 8,
        borderColor: "var(--lk-border-strong)",
        boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
      }}
      className="pointer-events-none absolute z-30 border bg-[var(--lk-surface)] p-3"
    >
      <p className="mb-2 text-xs font-medium" style={{ color: "var(--lk-text-muted)" }}>
        Bulan: {String(label ?? "")}
      </p>

      <div className="space-y-1.5">
        {(payload as TrendTooltipEntry[]).map((entry) => (
          <div key={String(entry.dataKey ?? entry.name)} className="flex items-center justify-between gap-3">
            <span className="inline-flex min-w-0 items-center gap-2 text-sm" style={{ color: "var(--lk-text)" }}>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: entry.color ?? "var(--lk-primary)" }}
              />
              <span className="truncate">{entry.name}</span>
            </span>
            <span className="shrink-0 text-sm figure" style={{ color: "var(--lk-text)" }}>
              {compactValue(Number(entry.value ?? 0), currencySymbol)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ReportsCharts({
  trendData,
  forecastCategoryData,
  trendMonths,
}: ReportsChartsProps) {
  const { effectiveCurrency, rateFromIDR } = useDisplayCurrency();
  const reducedMotion = useReducedMotion();
  const [localTrendMonths, setLocalTrendMonths] = useState(trendMonths);
  const [visibleLines, setVisibleLines] = useState({ income: true, expense: true });
  const [showDataTable, setShowDataTable] = useState(false);

  const visibleTrendData = trendData.slice(-localTrendMonths);
  const rangeIndex = [6, 10, 12].indexOf(localTrendMonths);

  const convertedTrendData = visibleTrendData.map((item) => ({
    ...item,
    income: convertFromIDR(item.income, effectiveCurrency, rateFromIDR),
    expense: convertFromIDR(item.expense, effectiveCurrency, rateFromIDR),
    cashflow: convertFromIDR(item.cashflow, effectiveCurrency, rateFromIDR),
  }));

  const forecastBars = forecastCategoryData.map((item) => ({
    name: item.category,
    value: convertFromIDR(item.forecastAmount, effectiveCurrency, rateFromIDR),
  }));
  const currencySymbol = getCurrencySymbol(effectiveCurrency);
  const maxForecastValue = forecastBars.reduce((max, item) => Math.max(max, item.value), 0);


  return (
    <>
      <article className="section-card min-w-0 max-w-full overflow-hidden lg:col-span-12">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-medium">Tren pemasukan vs pengeluaran</h2>
            <p className="mt-0.5 text-sm" style={{ color: "var(--lk-text-muted)" }}>
              Pergerakan bulanan berdasarkan data transaksi tersimpan.
            </p>
          </div>
          <div
            className={`${styles.rangeFilter} shrink-0 self-start sm:self-center`}
            aria-label="Rentang waktu grafik"
            style={{ "--range-index": rangeIndex } as React.CSSProperties}
          >
            <span className={styles.rangeIndicator} aria-hidden="true" />
            {[6, 10, 12].map((months) => (
              <button
                key={months}
                type="button"
                onClick={() => setLocalTrendMonths(months)}
                aria-pressed={localTrendMonths === months}
                className={`${styles.rangeButton} ${localTrendMonths === months ? styles.rangeButtonActive : ""}`}
              >
                {months} bln
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className={styles.seriesLegend} aria-label="Seri grafik">
            {(["income", "expense"] as const).map((key) => {
              const color = key === "income" ? "var(--lk-income)" : "var(--lk-text-muted)";
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={visibleLines[key]}
                  className={`${styles.legendButton} ${visibleLines[key] ? styles.legendButtonActive : ""}`}
                  style={{ "--series-color": color } as React.CSSProperties}
                  onClick={() => setVisibleLines((current) => ({ ...current, [key]: !current[key] }))}
                >
                  <span className={styles.legendLine} aria-hidden="true" />
                  {key === "income" ? "Pemasukan" : "Pengeluaran"}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowDataTable((prev) => !prev)}
            aria-expanded={showDataTable}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 text-[13px] font-medium"
            style={{ color: "var(--lk-text-muted)" }}
          >
            <ChevronRight
              size={16}
              aria-hidden="true"
              style={{ color: "var(--lk-text-faint)", transform: showDataTable ? "rotate(90deg)" : "none", transition: "transform 150ms ease" }}
            />
            <span>{showDataTable ? "Sembunyikan tabel" : "Lihat tabel data"}</span>
          </button>
        </div>

        {showDataTable ? (
          <div className="mt-4 overflow-x-auto rounded-xl border" style={{ borderColor: "var(--lk-border)", backgroundColor: "var(--lk-bg)" }}>
            <table className="chart-data">
              <caption className="sr-only">Pemasukan, pengeluaran, dan arus kas bulanan</caption>
              <thead>
                <tr>
                  <th scope="col">Bulan</th>
                  <th scope="col">Pemasukan</th>
                  <th scope="col">Pengeluaran</th>
                  <th scope="col">Arus kas</th>
                </tr>
              </thead>
              <tbody>
                {visibleTrendData.map((item) => (
                  <tr key={item.month}>
                    <th scope="row">{item.month}</th>
                    <td><CurrencyAmount amountIDR={item.income} /></td>
                    <td><CurrencyAmount amountIDR={item.expense} /></td>
                    <td><CurrencyAmount amountIDR={item.cashflow} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {!trendData.length ? (
          <p className="mt-4 text-sm" style={{ color: "var(--lk-text-muted)" }}>Belum ada data tren</p>
        ) : (
          <ChartBox className="relative mt-4 h-[250px] w-full min-w-0 overflow-visible">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200} initialDimension={{ width: 640, height: 250 }}>
              <LineChart
                key={`${localTrendMonths}-${visibleLines.income ? "1" : "0"}-${visibleLines.expense ? "1" : "0"}`}
                data={convertedTrendData}
                accessibilityLayer
                margin={{
                  top: 10,
                  right: 12,
                  left: 6,
                  bottom: 5,
                }}>
                <CartesianGrid stroke="var(--lk-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="month"
                  tickFormatter={shortMonthLabel}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  tick={{ fill: "var(--lk-text-faint)", fontFamily: "var(--font-sans)" }}
                  minTickGap={8}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tickFormatter={compactCurrency}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  tick={{ fill: "var(--lk-text-faint)", fontFamily: "var(--font-sans)" }}
                />
                <Tooltip
                  content={<CustomTooltip currencySymbol={currencySymbol} />}
                  wrapperStyle={{ pointerEvents: "none", zIndex: 30 }}
                  cursor={{ stroke: "var(--lk-border-strong)", strokeDasharray: "4 4" }}
                />
                {visibleLines.income ? (
                  <Line
                    key="line-income"
                    type="monotone"
                    dataKey="income"
                    name="Pemasukan"
                    stroke="var(--lk-income)"
                    strokeWidth={2.6}
                    dot={false}
                    activeDot={{ r: 6, strokeWidth: 2, stroke: "var(--lk-surface)" }}
                    animationDuration={650}
                    animationBegin={0}
                    animationEasing="ease-out"
                    isAnimationActive={!reducedMotion}
                  />
                ) : null}
                {visibleLines.expense ? (
                  <Line
                    key="line-expense"
                    type="monotone"
                    dataKey="expense"
                    name="Pengeluaran"
                    stroke="var(--lk-text-muted)"
                    strokeWidth={2.6}
                    dot={false}
                    activeDot={{ r: 6, strokeWidth: 2, stroke: "var(--lk-surface)" }}
                    animationDuration={650}
                    animationBegin={0}
                    animationEasing="ease-out"
                    isAnimationActive={!reducedMotion}
                  />
                ) : null}
              </LineChart>
            </ResponsiveContainer>
          </ChartBox>
        )}
      </article>



      <article className="section-card min-w-0 max-w-full overflow-hidden lg:col-span-7">
        <h2 className="text-base font-medium">Tren arus kas</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--lk-text-muted)" }}>
          Nilai positif berarti pemasukan lebih besar dari pengeluaran.
        </p>

        {!convertedTrendData.length ? (
          <p className="mt-4 text-sm" style={{ color: "var(--lk-text-muted)" }}>Belum ada data arus kas</p>
        ) : (
          <ChartBox className="mt-4 h-[240px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200} initialDimension={{ width: 520, height: 240 }}>
              <BarChart
                data={convertedTrendData}
                accessibilityLayer
                margin={{
                  top: 10,
                  right: 10,
                  left: 6,
                  bottom: 5,
                }}
              >
                <CartesianGrid stroke="var(--lk-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="month"
                  tickFormatter={shortMonthLabel}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  tick={{ fill: "var(--lk-text-faint)", fontFamily: "var(--font-sans)" }}
                  minTickGap={8}
                  interval="preserveStartEnd"
                />
                <YAxis
                  width={54}
                  tickFormatter={compactCurrency}
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  tick={{ fill: "var(--lk-text-faint)", fontFamily: "var(--font-sans)" }}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0), effectiveCurrency)}
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid var(--lk-border-strong)",
                    backgroundColor: "var(--lk-surface)",
                    color: "var(--lk-text)",
                  }}
                />
                <Bar dataKey="cashflow" maxBarSize={40} radius={[4, 4, 0, 0]} isAnimationActive={!reducedMotion} animationDuration={650}>
                  {convertedTrendData.map((item) => (
                    <Cell key={item.month} fill={item.cashflow < 0 ? "var(--lk-expense)" : item === convertedTrendData[convertedTrendData.length - 1] ? "var(--lk-primary)" : "var(--lk-border-strong)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartBox>
        )}
      </article>

      <article className="section-card min-w-0 max-w-full overflow-hidden lg:col-span-5">
        <h2 className="text-base font-medium">Estimasi per kategori</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--lk-text-muted)" }}>
          Estimasi pengeluaran per kategori bulan berikutnya.
        </p>

        {!forecastBars.length ? (
          <p className="mt-4 text-sm" style={{ color: "var(--lk-text-muted)" }}>
            Estimasi kategori belum tersedia.
          </p>
        ) : (
          <>
            <div className="mt-4 space-y-2 sm:hidden">
              {forecastBars.map((item) => {
                const ratio = maxForecastValue > 0 ? Math.max(0, Math.min(100, (item.value / maxForecastValue) * 100)) : 0;
                return (
                  <div key={item.name} className="soft-inset w-full min-w-0 overflow-hidden">
                    <div className="flex w-full min-w-0 items-center justify-between gap-2">
                      <p className="min-w-0 flex-1 truncate text-sm font-medium" style={{ color: "var(--lk-text)" }}>
                        {item.name}
                      </p>
                      <p className="shrink-0 text-xs figure whitespace-nowrap" style={{ color: "var(--lk-text)" }}>
                        {compactValue(item.value, currencySymbol)}
                      </p>
                    </div>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full" style={{ backgroundColor: "var(--lk-surface-raised)" }}>
                      <div
                        className="h-full rounded-full" style={{ backgroundColor: "var(--lk-primary)", width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <ChartBox className="mt-4 hidden h-[260px] w-full min-w-0 sm:block">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200} initialDimension={{ width: 380, height: 260 }}>
                <BarChart
                  layout="vertical"
                  data={forecastBars}
                  accessibilityLayer
                  margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid stroke="var(--lk-border)" strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tickFormatter={compactCurrency} tickLine={false} axisLine={false} fontSize={12} tick={{ fill: "var(--lk-text-faint)", fontFamily: "var(--font-sans)" }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={126}
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    tick={{ fill: "var(--lk-text-faint)", fontFamily: "var(--font-sans)" }}
                    tickFormatter={(val: string) => (val.length > 16 ? `${val.slice(0, 15)}…` : val)}
                  />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value ?? 0), effectiveCurrency)}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid var(--lk-border-strong)",
                      backgroundColor: "var(--lk-surface)",
                      color: "var(--lk-text)",
                    }}
                  />
                  <Bar dataKey="value" maxBarSize={28} radius={[0, 4, 4, 0]} isAnimationActive={!reducedMotion} animationDuration={650}>
                    {forecastBars.map((item, index) => (
                      <Cell key={item.name} fill={index === 0 ? "var(--lk-primary)" : "var(--lk-border-strong)"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartBox>
          </>
        )}
      </article>
    </>
  );
}
