"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { ProductImage } from "@/components/product-image";

export interface CarouselItem {
  id: string;
  room: string;
  style: string;
  title: string;
  href: string;
  image: string;
  imageAlt: string;
}

export function EditorialCarousel({ items, title = "Inspiration" }: { items: CarouselItem[]; title?: string }) {
  const trackRef = useRef<HTMLDivElement>(null);

  function scrollByCard(direction: 1 | -1) {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".ss-carousel-card");
    const amount = card ? card.offsetWidth + 16 : track.clientWidth * 0.8;
    track.scrollBy({ left: amount * direction, behavior: "smooth" });
  }

  return (
    <section id="inspiration" className="ss-carousel-section scroll-mt-24" aria-labelledby="ss-carousel-title">
      <div className="container">
        <div className="ss-carousel-head">
          <div>
            <span className="ss-eyebrow">Inspiration Ideas</span>
            <h2 id="ss-carousel-title" className="display display-md">
              {title}
            </h2>
          </div>
          <div className="ss-carousel-nav">
            <button type="button" className="ss-carousel-btn" onClick={() => scrollByCard(-1)} aria-label="Inspirasi sebelumnya">
              <ChevronLeft size={19} aria-hidden="true" />
            </button>
            <button type="button" className="ss-carousel-btn" onClick={() => scrollByCard(1)} aria-label="Inspirasi berikutnya">
              <ChevronRight size={19} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="ss-carousel-track" ref={trackRef} role="list" aria-label="Inspirasi ruangan">
          {items.map((item) => (
            <article key={item.id} className="ss-carousel-card" role="listitem">
              <Link href={item.href} className="ss-carousel-link" aria-label={`${item.title} — coba di SmartSpace`}>
                <div className="ss-carousel-visual">
                  <ProductImage src={item.image} alt={item.imageAlt} className="ss-carousel-img" />
                  <span className="ss-carousel-pills">
                    <span className="ss-carousel-pill">{item.room}</span>
                    <span className="ss-carousel-pill">{item.style}</span>
                  </span>
                </div>
                <div className="ss-carousel-caption">
                  <h3>{item.title}</h3>
                  <span className="ss-carousel-arrow" aria-hidden="true">
                    <ArrowRight size={17} />
                  </span>
                </div>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
