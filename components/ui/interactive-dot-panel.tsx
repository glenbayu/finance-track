"use client";

import type { CSSProperties, MouseEventHandler, ReactNode } from "react";

type InteractiveDotPanelProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  interactive?: boolean;
  onMouseMove?: MouseEventHandler<HTMLDivElement>;
  onMouseEnter?: MouseEventHandler<HTMLDivElement>;
  onMouseLeave?: MouseEventHandler<HTMLDivElement>;
};

export default function InteractiveDotPanel({
  children,
  className = "",
  style,
  onMouseMove,
  onMouseEnter,
  onMouseLeave,
}: InteractiveDotPanelProps) {
  return (
    <div
      style={style}
      className={`interactive-dot-panel ${className}`}
      onMouseMove={onMouseMove}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </div>
  );
}
