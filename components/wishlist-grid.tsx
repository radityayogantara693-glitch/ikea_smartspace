"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Heart, HeartOff } from "lucide-react";
import { ProductImage } from "@/components/product-image";
import { formatIDR } from "@/lib/format";
import { getProductImage } from "@/lib/product-images";
import type { Product } from "@/lib/types";
import { useWishlist } from "@/lib/wishlist";

export function WishlistGrid({ products }: { products: Product[] }) {
  const wishlist = useWishlist();

  const saved = useMemo(
    () => products.filter((product) => wishlist.ids.includes(product.id)),
    [products, wishlist.ids],
  );

  if (!wishlist.ready) {
    return (
      <div className="ss-wishlist-grid" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <div key={index} className="ss-wishlist-skeleton" />
        ))}
      </div>
    );
  }

  if (saved.length === 0) {
    return (
      <div className="panel empty-state ss-wishlist-empty">
        <span className="empty-icon" aria-hidden="true">
          <Heart size={26} />
        </span>
        <h2>Belum ada produk favorit</h2>
        <p>Tekan ikon hati pada produk atau hasil rekomendasi untuk menyimpannya di sini.</p>
        <div className="flex flex-wrap justify-center gap-2 mt-2">
          <Link href="/products" className="btn btn-primary">
            Jelajahi produk
          </Link>
          <Link href="/recommend" className="btn btn-secondary">
            Mulai rekomendasi
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="stack-m">
      <p className="meta" aria-live="polite">
        {saved.length} produk tersimpan
      </p>
      <div className="ss-wishlist-grid">
        {saved.map((product) => (
          <article key={product.id} className="ss-wishlist-card">
            <div className="ss-wishlist-media">
              <Link href={`/products/${product.id}`} tabIndex={-1} aria-hidden="true" className="ss-wishlist-media-link">
                <ProductImage
                  src={getProductImage(product.sku)}
                  alt={`Foto ${product.name} — ${product.category} IKEA, warna ${product.color}`}
                  className="ss-wishlist-photo"
                />
              </Link>
              <button
                type="button"
                className="ss-wishlist-remove"
                aria-label={`Hapus ${product.name} dari Favorit`}
                title="Hapus dari Favorit"
                onClick={() => wishlist.remove(product.id)}
              >
                <Heart size={18} aria-hidden="true" fill="currentColor" />
              </button>
            </div>
            <div className="ss-wishlist-body">
              <span className="ss-wishlist-cat">
                {product.category} · {product.style}
              </span>
              <h3>
                <Link href={`/products/${product.id}`}>{product.name}</Link>
              </h3>
              <p className="ss-wishlist-price">{formatIDR(product.price_idr)}</p>
              <div className="ss-wishlist-actions">
                <Link href={`/products/${product.id}`} className="ss-wishlist-detail">
                  Lihat Detail <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="ss-wishlist-remove-text"
                  onClick={() => wishlist.remove(product.id)}
                >
                  <HeartOff size={14} aria-hidden="true" /> Hapus
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
