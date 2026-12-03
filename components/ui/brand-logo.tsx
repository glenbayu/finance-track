import React from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
  withBackground?: boolean;
  priority?: boolean;
}

/** Uses CSS background gradients + solid SVG fills so Next.js route swaps never drop url(#id) gradients. */
export default function BrandLogo({
  size = 48,
  className = "",
  withBackground = true,
}: BrandLogoProps) {
  const svgMarkup = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={withBackground ? "block h-full w-full" : `block shrink-0 ${className}`}
      aria-label={withBackground ? undefined : "Finance Journal Logo"}
      role={withBackground ? undefined : "img"}
      aria-hidden={withBackground ? true : undefined}
    >
      <g transform={withBackground ? undefined : "translate(50 50) scale(1.26) translate(-50 -50)"}>
        <path
          d="M31 23C31 20.7909 32.7909 19 35 19H71.5C74.5376 19 77 21.4624 77 24.5V71.5C77 73.433 75.433 75 73.5 75H35C32.7909 75 31 73.2091 31 71V23Z"
          fill={withBackground ? "#80f9c8" : "var(--lk-primary)"}
          fillOpacity={withBackground ? 0.28 : 0.24}
        />

        <path
          d="M23 27.5C23 23.9101 25.9101 21 29.5 21H65.5C69.6421 21 73 24.3579 73 28.5V73.5C73 76.5376 70.5376 79 67.5 79H29.5C25.9101 79 23 76.0899 23 72.5V27.5Z"
          fill={withBackground ? "#ffffff" : "var(--lk-primary)"}
        />

        <path
          d="M23 27.5C23 23.9101 25.9101 21 29.5 21H31.5V79H29.5C25.9101 79 23 76.0899 23 72.5V27.5Z"
          fill={withBackground ? "#0d3527" : "#000000"}
          fillOpacity={withBackground ? 0.1 : 0.14}
        />

        <line
          x1="36"
          y1="35"
          x2="43"
          y2="35"
          stroke={withBackground ? "#114232" : "var(--lk-primary-ink)"}
          strokeOpacity={withBackground ? 0.3 : 0.72}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <line
          x1="36"
          y1="45"
          x2="47"
          y2="45"
          stroke={withBackground ? "#114232" : "var(--lk-primary-ink)"}
          strokeOpacity={withBackground ? 0.24 : 0.56}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        <path
          d="M47 21V39.5L53 34.8L59 39.5V21H47Z"
          fill={withBackground ? "#16573e" : "var(--lk-primary-ink)"}
        />

        <path
          d="M47 55.5C47 46.5 56 40.5 75.5 36.5C75.5 53.5 66 67.5 49.8 68.5C48 68.6 47 62.5 47 55.5Z"
          fill="#34d399"
        />
        <path
          d="M49.5 64C56 56.5 63.5 48.5 71 41.5"
          stroke="#064e3b"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );

  if (!withBackground) {
    return svgMarkup;
  }

  return (
    <span
      role="img"
      aria-label="Finance Journal Logo"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: "24%",
        background: "linear-gradient(145deg, #185a43 0%, #114232 52%, #071f16 100%)",
        boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.14)",
      }}
    >
      {svgMarkup}
    </span>
  );
}
