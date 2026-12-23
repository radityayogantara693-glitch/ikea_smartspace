"use client";

import { useMemo, useState } from "react";
import { Camera, Expand } from "lucide-react";
import { ProductImage } from "@/components/product-image";
import { getProductImages } from "@/lib/product-images";
import type { Product } from "@/lib/types";

interface GalleryView {
  src: string;
  label: string;
  alt: string;
  crop: "full" | "detail" | "corner";
}

/**
 * Real IKEA photo gallery. When IKEA provides multiple shots for a SKU they
 * are all shown; single-photo SKUs get crop-based close-up views of the same
 * authentic image so the thumbnail strip always has 3 selectable views.
 */
export function ProductGallery({ product }: { product: Product }) {
  const views = useMemo<GalleryView[]>(() => {
    const images = getProductImages(product.sku);
    const baseAlt = `Foto ${product.name} — ${product.category} IKEA, warna ${product.color}`;
    const list: GalleryView[] = images.slice(0, 4).map((src, index) => ({
      src,
      label: index === 0 ? "Tampak utama" : index === 1 ? "Suasana ruangan" : `Sudut ${index + 1}`,
      alt: index === 0 ? baseAlt : `${baseAlt} — tampilan ${index + 1}`,
      crop: "full",
    }));
    if (list.length < 3 && images[0]) {
      list.push(
        { src: images[0], label: "Detail", alt: `${baseAlt} — detail material`, crop: "detail" },
        { src: images[0], label: "Sudut", alt: `${baseAlt} — sudut alternatif`, crop: "corner" },
      );
    }
    return list.slice(0, 4);
  }, [product]);

  const [active, setActive] = useState(0);
  const current = views[active] ?? views[0];

  return (
    <div className="ss-gallery">
      <div key={`${active}-${current?.crop}`} className={`ss-gallery-main is-${current?.crop ?? "full"}`}>
        <ProductImage
          key={`${current?.src}-${current?.crop}`}
          src={current?.src ?? ""}
          alt={current?.alt ?? product.name}
          className="ss-gallery-photo"
          priority
        />
        <span className="ss-gallery-badge">
          <Camera size={13} aria-hidden="true" /> Foto produk IKEA
        </span>
        <span className="ss-gallery-count">
          <Expand size={13} aria-hidden="true" /> {active + 1}/{views.length}
        </span>
      </div>

      <div className="ss-gallery-thumbs" role="group" aria-label={`Thumbnail foto ${product.name}`}>
        {views.map((view, index) => (
          <button
            key={`${view.src}-${view.label}`}
            type="button"
            className={`ss-gallery-thumb is-${view.crop}`}
            aria-label={`Tampilkan ${view.label} dari ${product.name}`}
            aria-pressed={index === active}
            onClick={() => setActive(index)}
          >
            <ProductImage src={view.src} alt="" className="ss-gallery-thumb-img" />
            <span>{view.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
