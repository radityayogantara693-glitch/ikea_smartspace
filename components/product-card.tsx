import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { ProductImage } from "@/components/product-image";
import { formatIDR, formatNumber } from "@/lib/format";
import { getProductImage } from "@/lib/product-images";
import type { Product } from "@/lib/types";

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="ss-product-card">
      <div className="ss-product-media">
        <span className="ss-product-tag">{product.category}</span>
        <FavoriteButton productId={product.id} productName={product.name} variant="icon" className="ss-product-fav" />
        <Link
          href={`/products/${product.id}`}
          className="ss-product-illustration"
          aria-label={`Lihat detail ${product.name}`}
          tabIndex={-1}
        >
          <ProductImage
            src={getProductImage(product.sku)}
            alt={`Foto ${product.name} — ${product.category} IKEA, warna ${product.color}`}
            className="ss-product-photo"
          />
        </Link>
        <span className="ss-product-size-chip">
          {formatNumber(product.width_cm)} × {formatNumber(product.depth_cm)} × {formatNumber(product.height_cm)} cm
        </span>
      </div>
      <div className="ss-product-body">
        <h3 className="ss-product-title">
          <Link href={`/products/${product.id}`}>{product.name}</Link>
        </h3>
        <p className="ss-price">{formatIDR(product.price_idr)}</p>
        <Link href={`/products/${product.id}`} className="ss-product-detail-link" aria-label={`Lihat detail ${product.name}`}>
          Lihat Detail <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
