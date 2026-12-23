"use client";

import { useState } from "react";
import { BadgeCheck, Heart, Ruler, ShieldCheck } from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { formatIDR, formatNumber } from "@/lib/format";
import { productSizeVariants } from "@/lib/product-display";
import type { ClearanceRule, Product } from "@/lib/types";

export function ProductInfoPanel({
  product,
  rule,
  rating,
}: {
  product: Product;
  rule: Pick<ClearanceRule, "front_clearance_cm" | "side_clearance_cm">;
  rating: { rating: number; reviews: number };
}) {
  const variants = productSizeVariants(product);
  const [selected, setSelected] = useState(0);
  const active = variants[Math.min(selected, variants.length - 1)] ?? variants[0];
  const requiredWidth = active.width_cm + 2 * rule.side_clearance_cm;
  const requiredDepth = active.depth_cm + rule.front_clearance_cm;

  return (
    <div className="ss-pdp-info">
      <div className="ss-chip-row">
        <span className="ss-spec-chip ss-spec-chip-brand">{product.category}</span>
        <span className="ss-spec-chip">{product.style}</span>
        <span className="ss-spec-chip">{product.color}</span>
      </div>

      <h1 className="ss-pdp-title">{product.name}</h1>

      <div className="ss-rating-row">
        <span className="ss-rating-stars" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((star) => (
            <svg key={star} width="16" height="16" viewBox="0 0 24 24" fill={star <= Math.round(rating.rating) ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8">
              <path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9L12 2.6z" />
            </svg>
          ))}
        </span>
        <strong>{rating.rating.toFixed(1)}</strong>
        <span className="meta">({rating.reviews} ulasan)</span>
      </div>

      <p className="ss-pdp-price">{formatIDR(product.price_idr)}</p>
      <p className="ss-pdp-desc">{product.description}</p>

      <div className="ss-pdp-option">
        <div className="ss-pdp-option-head">
          <span className="ss-pdp-option-label">Ukuran</span>
          <strong>
            {formatNumber(active.width_cm)} × {formatNumber(active.depth_cm)} × {formatNumber(active.height_cm)} cm
          </strong>
        </div>
        <div className="ss-size-options" role="group" aria-label="Pilih varian ukuran">
          {variants.map((variant, index) => (
            <button
              key={variant.label}
              type="button"
              className="ss-size-btn"
              aria-pressed={index === selected}
              title={variant.note}
              onClick={() => setSelected(index)}
            >
              {variant.label}
            </button>
          ))}
        </div>
        {variants.length > 1 ? (
          <p className="ss-pdp-option-note">
            {active.note} · pilihan ukuran lain hanya simulasi tampilan, bukan perubahan katalog.
          </p>
        ) : (
          <p className="ss-pdp-option-note">Ukuran sesuai katalog IKEA.</p>
        )}
      </div>

      <div className="ss-pdp-specs" aria-label="Spesifikasi ukuran P kali L kali T">
        <div>
          <span>P</span>
          <strong>{formatNumber(active.width_cm)}</strong>
          <small>Panjang · cm</small>
        </div>
        <div>
          <span>L</span>
          <strong>{formatNumber(active.depth_cm)}</strong>
          <small>Lebar · cm</small>
        </div>
        <div>
          <span>T</span>
          <strong>{formatNumber(active.height_cm)}</strong>
          <small>Tinggi · cm</small>
        </div>
      </div>

      <div className="ss-pdp-clearance">
        <span className="ss-pdp-clearance-icon" aria-hidden="true">
          <ShieldCheck size={19} />
        </span>
        <div>
          <strong>Catatan clearance</strong>
          <p>
            Butuh ruang bersih minimal <strong>{formatNumber(requiredWidth)} × {formatNumber(requiredDepth)} cm</strong>{" "}
            termasuk clearance {rule.front_clearance_cm} cm di depan dan {rule.side_clearance_cm} cm di tiap samping.
          </p>
        </div>
      </div>

      <div className="ss-pdp-badges">
        <span>
          <Ruler size={14} aria-hidden="true" /> Dimensi P × L × T
        </span>
        <span>
          <BadgeCheck size={14} aria-hidden="true" /> Cocok untuk {product.room_types.join(", ")}
        </span>
      </div>

      <FavoriteButton productId={product.id} productName={product.name} className="ss-pdp-fav" />

      <p className="ss-pdp-no-cart">
        <Heart size={14} aria-hidden="true" /> Simpan ke Favorit untuk dibandingkan, lalu cek kesesuaian tata letaknya
        di SmartSpace.
      </p>
    </div>
  );
}
