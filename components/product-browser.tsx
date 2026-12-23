"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Heart, Search, SearchX, Trash2 } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { CATEGORIES, STYLES, type Product } from "@/lib/types";
import { useWishlist } from "@/lib/wishlist";

export function ProductBrowser({
  initialProducts,
  mode = "catalog",
  initialQuery = "",
}: {
  initialProducts: Product[];
  mode?: "catalog" | "wishlist";
  initialQuery?: string;
}) {
  const wishlist = useWishlist();
  const [search, setSearch] = useState(initialQuery);
  const [category, setCategory] = useState("");
  const [style, setStyle] = useState("");

  const baseProducts = useMemo(() => {
    if (mode === "wishlist") return initialProducts.filter((product) => wishlist.ids.includes(product.id));
    return initialProducts;
  }, [initialProducts, mode, wishlist.ids]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseProducts.filter((product) => {
      if (category && product.category !== category) return false;
      if (style && product.style !== style) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.style.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q)
      );
    });
  }, [baseProducts, search, category, style]);

  const hasFilter = Boolean(search.trim() || category || style);
  const isWishlist = mode === "wishlist";
  const loadingWishlist = isWishlist && !wishlist.ready;

  function resetFilters() {
    setSearch("");
    setCategory("");
    setStyle("");
  }

  return (
    <div className="stack-m">
      <div className="ss-catalog-toolbar">
        <div className="search-box">
          <label htmlFor="catalog-query" className="sr-only">
            Cari produk berdasarkan nama, SKU, kategori, atau gaya
          </label>
          <Search size={18} aria-hidden="true" />
          <input
            id="catalog-query"
            className="input"
            type="search"
            placeholder="Cari produk…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="ss-toolbar-select">
          <label htmlFor="catalog-category" className="sr-only">
            Saring kategori
          </label>
          <select id="catalog-category" className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">Semua kategori</option>
            {CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        {hasFilter ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
            Reset
          </button>
        ) : null}
        {isWishlist && wishlist.count > 0 ? (
          <button type="button" className="btn btn-ghost btn-sm text-[var(--danger)]" onClick={() => wishlist.clear()}>
            <Trash2 size={15} aria-hidden="true" /> Kosongkan favorit
          </button>
        ) : null}
      </div>

      <div className="ss-style-filter" role="group" aria-label="Saring gaya interior">
        <button type="button" className="chip" aria-pressed={style === ""} onClick={() => setStyle("")}>
          Semua gaya
        </button>
        {STYLES.map((item) => (
          <button key={item} type="button" className="chip" aria-pressed={style === item} onClick={() => setStyle(item)}>
            {item}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="meta" aria-live="polite">
          {loadingWishlist
            ? "Memuat favorit…"
            : isWishlist
              ? `${filtered.length} dari ${wishlist.count} favorit`
              : `${filtered.length} dari ${initialProducts.length} produk`}
        </p>
        {category ? <span className="badge badge-info">Kategori: {category}</span> : null}
        {style ? <span className="badge badge-accent">Gaya: {style}</span> : null}
      </div>

      {loadingWishlist ? (
        <div className="ss-product-grid" aria-hidden="true">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="ss-product-skeleton" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel empty-state">
          <span className="empty-icon" aria-hidden="true">
            {isWishlist && wishlist.count === 0 ? <Heart size={26} /> : <SearchX size={26} />}
          </span>
          <h2>{isWishlist && wishlist.count === 0 ? "Belum ada favorit" : "Tidak ada hasil"}</h2>
          <p>
            {isWishlist && wishlist.count === 0
              ? "Tekan ikon hati pada produk untuk menyimpannya di sini."
              : "Coba kata kunci atau filter lain."}
          </p>
          {isWishlist && wishlist.count === 0 ? (
            <Link href="/products" className="btn btn-primary mt-2">
              Jelajahi produk
            </Link>
          ) : (
            <button type="button" className="btn btn-secondary mt-2" onClick={resetFilters}>
              Reset
            </button>
          )}
        </div>
      ) : (
        <div className="ss-product-grid">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
