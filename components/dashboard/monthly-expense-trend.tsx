"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { convertFromIDR, formatCurrency } from "@/lib/utils/currency";
import { useDisplayCurrency } from "@/hooks/use-display-currency";
import { useAmountPrivacy } from "@/hooks/use-amount-privacy";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import CurrencyAmount from "@/components/ui/currency-amount";
import ChartBox from "@/components/ui/chart-box";

type MonthlyExpenseTrendItem = {
  month: string;
  expense: number;
};

type MonthlyExpenseTrendProps = {
  data: MonthlyExpenseTrendItem[];
};

type ExpenseTrendTooltipEntry = {
  value?: number | string | null;
};

type ExpenseTrendTooltipProps = {
  active?: boolean;
  label?: string | number;
  payload?: ExpenseTrendTooltipEntry[];
  currency: ReturnType<typeof useDisplayCurrency>["effectiveCurrency"];
  isHidden?: boolean;
};

function formatMonthLabel(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) return month;
  const [year, monthNum] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNum - 1, 1));

  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

function ExpenseTrendTooltip({
  active,
  payload,
  label,
  currency,
  isHidden = false,
}: ExpenseTrendTooltipProps) {
  if (!active || !payload?.length) return null;

  const amount = Number(payload[0]?.value ?? 0);

  return (
    <div
      className="rounded-lg px-3 py-2"
      style={{
        backgroundColor: "var(--lk-surface)",
        border: "1px solid var(--lk-border-strong)",
      }}
    >
      <p className="text-sm font-medium" style={{ color: "var(--lk-text)" }}>
        {String(label ?? "")}
      </p>
      <p className="mt-0.5 text-sm figure" style={{ color: "var(--lk-text)" }}>
        {isHidden ? "••••••" : formatCurrency(amount, currency)}
      </p>
    </div>
  );
}

export default function MonthlyExpenseTrend({
  data,
}: MonthlyExpenseTrendProps) {
  const { effectiveCurrency, rateFromIDR } = useDisplayCurrency();
  const { isHiddenByDefault } = useAmountPrivacy();
  const reducedMotion = useReducedMotion();

  const chartData = data.map((item) => ({
    ...item,
    expenseConverted: convertFromIDR(item.expense, effectiveCurrency, rateFromIDR),
    label: formatMonthLabel(item.month),
  }));

  const lastIndex = chartData.length - 1;

  return (
    <div className="flex flex-col h-full w-full">
      <div className="mb-5">
        <h3 className="text-base font-medium" style={{ color: "var(--lk-text)" }}>Tren pengeluaran bulanan</h3>
        <p className="text-xs mt-1" style={{ color: "var(--lk-text-muted)" }}>Perbandingan total pengeluaran beberapa bulan terakhir</p>
      </div>

      <ChartBox className="relative h-[220px] min-h-[220px] w-full flex-1">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220} initialDimension={{ width: 480, height: 220 }}>
          <AreaChart
            data={chartData}
            accessibilityLayer
            margin={{ top: 10, right: 8, left: 2, bottom: 0 }}
          >
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: "var(--lk-text-faint)", fontFamily: "var(--font-sans)" }}
              tickFormatter={(val: string) => String(val).split(" ")[0]}
              minTickGap={8}
              interval="preserveStartEnd"
              dy={10}
            />
            <YAxis
              width={54}
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: "var(--lk-text-faint)", fontFamily: "var(--font-sans)" }}
              tickFormatter={(val) => {
                if (isHiddenByDefault) return "••";
                if (val >= 1000000) return `${(val / 1000000).toFixed(1)} jt`;
                if (val >= 1000) return `${(val / 1000).toFixed(0)} rb`;
                return String(val);
              }}
            />
            <defs>
              <linearGradient id="expenseTrendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--lk-primary)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--lk-primary)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <Tooltip
              content={<ExpenseTrendTooltip currency={effectiveCurrency} isHidden={isHiddenByDefault} />}
              cursor={{ stroke: "var(--lk-border-strong)", strokeWidth: 1, strokeDasharray: "4 4" }}
            />
            <Area
              type="monotone"
              dataKey="expenseConverted"
              stroke="var(--lk-primary)"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#expenseTrendGrad)"
              animationDuration={1000}
              isAnimationActive={!reducedMotion}
              dot={(props) =>
                props.index === lastIndex ? (
                  <circle
                    key={`dot-${props.index}`}
                    cx={props.cx}
                    cy={props.cy}
                    r={3.5}
                    fill="var(--lk-primary)"
                  />
                ) : null
              }
              activeDot={{ r: 4, strokeWidth: 0, fill: "var(--lk-primary)" }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartBox>
      <details className="lk-disclosure mt-4">
        <summary className="py-2">Lihat data pengeluaran</summary>
        <div className="overflow-x-auto"><table className="chart-data"><caption className="sr-only">Pengeluaran bulanan dalam mata uang tampilan</caption><thead><tr><th scope="col">Bulan</th><th scope="col">Pengeluaran</th></tr></thead><tbody>{data.map((item) => <tr key={item.month}><th scope="row">{formatMonthLabel(item.month)}</th><td><CurrencyAmount amountIDR={item.expense} /></td></tr>)}</tbody></table></div>
      </details>
    </div>
  );
}
