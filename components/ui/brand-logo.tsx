import React from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
  withBackground?: boolean;
  priority?: boolean;
}

export default function BrandLogo({
  size = 48,
  className = "",
  withBackground = true,
}: BrandLogoProps) {
  const barFill = withBackground ? "var(--lk-primary-ink)" : "var(--lk-primary)";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Finance Journal Logo"
      role="img"
    >
      {withBackground && (
        <rect width="100" height="100" rx="24" fill="var(--lk-primary)" />
      )}

      {/* 4 Ascending Semicircular Capsule Pills (100% Round Caps, Zero Sharp Edges) */}
      {/* Pillar 1 */}
      <rect x="18" y="56" width="11" height="26" rx="5.5" fill={barFill} />
      {/* Pillar 2 */}
      <rect x="35" y="44" width="11" height="38" rx="5.5" fill={barFill} />
      {/* Pillar 3 */}
      <rect x="52" y="34" width="11" height="48" rx="5.5" fill={barFill} />
      {/* Pillar 4 (Apex) */}
      <rect x="69" y="32" width="11" height="50" rx="5.5" fill={barFill} />
    </svg>
  );
}
