"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import ReportsCharts from "./reports-charts";

const DynamicReportsCharts = dynamic(() => import("./reports-charts"), {
  ssr: false,
  loading: () => (
    <>
      <div className="section-card h-[380px] animate-shimmer lg:col-span-7" />
      <div className="section-card h-[380px] animate-shimmer lg:col-span-5" />
      <div className="section-card h-[340px] animate-shimmer lg:col-span-7" />
      <div className="section-card h-[340px] animate-shimmer lg:col-span-5" />
    </>
  )
});

export default function DynamicReportsChartsWrapper(props: ComponentProps<typeof ReportsCharts>) {
  return <DynamicReportsCharts {...props} />;
}
