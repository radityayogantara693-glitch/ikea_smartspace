"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { FALLBACK_PRODUCT_IMAGE } from "@/lib/product-images";

/**
 * Image wrapper with a guaranteed local fallback so a missing/blocked asset
 * never renders a broken-image icon during build, preview, or deploy.
 */
export function ProductImage({
  src,
  alt,
  className = "",
  style,
  priority = false,
  sizes,
}: {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
  sizes?: string;
}) {
  const [current, setCurrent] = useState(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setCurrent(src);
    setFailed(false);
  }, [src]);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={failed || !current ? FALLBACK_PRODUCT_IMAGE : current}
      alt={alt}
      className={className}
      style={style}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      sizes={sizes}
      onError={() => {
        if (!failed) {
          setFailed(true);
          setCurrent(FALLBACK_PRODUCT_IMAGE);
        }
      }}
    />
  );
}
