import type { CSSProperties } from "react";

const WIDTHS = { sm: 86, md: 112, lg: 150 } as const;

export function IkeaLogo({
  size = "md",
  variant = "default",
  className,
  style,
}: {
  size?: keyof typeof WIDTHS;
  /** "light" adds the thin white oval border for use on blue/dark/photo backgrounds. */
  variant?: "default" | "light";
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={`ikea-logo ${className ?? ""}`}
      viewBox="0 0 170 68"
      role="img"
      aria-label="IKEA"
      style={{ width: WIDTHS[size], height: "auto", maxWidth: "100%", ...style }}
    >
      <rect
        x="1.5"
        y="1.5"
        width="167"
        height="65"
        rx="32.5"
        fill="#0058A3"
        stroke={variant === "light" ? "#FFFFFF" : "#0058A3"}
        strokeWidth="3"
      />
      <text
        x="82"
        y="47.5"
        textAnchor="middle"
        fontFamily="'Arial Black', 'Plus Jakarta Sans', Arial, sans-serif"
        fontWeight="900"
        fontStyle="italic"
        fontSize="36"
        letterSpacing="-0.6"
        fill="#FFDB0A"
      >
        IKEA
      </text>
      <text x="150" y="21" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="10" fill="#FFDB0A">
        ®
      </text>
    </svg>
  );
}
