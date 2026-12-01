"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type ChartBoxProps = {
  className?: string;
  children: ReactNode;
  fallback?: ReactNode;
};

/**
 * Gates Recharts ResponsiveContainer rendering until the container has non-zero
 * dimensions (prevents width(-1)/height(-1) warnings inside display:none layouts).
 */
export default function ChartBox({ className = "", children, fallback }: ChartBoxProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      setReady(rect.width > 0 && rect.height > 0);
    };

    update();
    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setReady(width > 0 && height > 0);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className}>
      {ready ? children : (fallback ?? <div className="h-full w-full rounded-xl animate-pulse" style={{ backgroundColor: "var(--lk-surface-raised)" }} />)}
    </div>
  );
}
