import Link from "next/link";
import { IkeaLogo } from "./ikea-logo";

export function Brand({
  href = "/",
  light = false,
  compact = false,
  className,
}: {
  href?: string;
  light?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`ss-brand ${compact ? "ss-brand-compact" : ""} ${className ?? ""}`}
      aria-label="IKEA SmartSpace — ke beranda"
    >
      <IkeaLogo size={compact ? "sm" : "md"} variant={light ? "light" : "default"} />
      <span className={`ss-brand-word ${light ? "is-light" : ""}`}>SmartSpace</span>
    </Link>
  );
}
