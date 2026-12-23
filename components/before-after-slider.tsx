"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronsLeftRight } from "lucide-react";
import { LayoutPlan } from "@/components/layout-preview";
import type { LayoutItem } from "@/lib/types";

export function BeforeAfterSlider({
  lengthCm,
  widthCm,
  clearanceCm,
  items,
  highlightSku,
}: {
  lengthCm: number;
  widthCm: number;
  clearanceCm: number;
  items: LayoutItem[];
  highlightSku?: string;
}) {
  const [position, setPosition] = useState(50);
  const [animating, setAnimating] = useState(false);
  const timerRef = useRef<number | null>(null);
  const hasAfter = items.length > 0;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  // Preset toggles glide smoothly; direct dragging stays immediate (no lag).
  function snapTo(next: number) {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setAnimating(true);
    setPosition(next);
    timerRef.current = window.setTimeout(() => {
      setAnimating(false);
      timerRef.current = null;
    }, 320);
  }

  return (
    <div className={`ss-ba ${animating ? "is-animating" : ""}`}>
      <div className="ss-ba-stage">
        <div className="ss-ba-layer ss-ba-after">
          <LayoutPlan
            lengthCm={lengthCm}
            widthCm={widthCm}
            clearanceCm={clearanceCm}
            items={items}
            mode="after"
            highlightSku={highlightSku}
            label={`Tata letak After ${lengthCm} kali ${widthCm} sentimeter berisi ${items.length} furnitur teratas yang muat`}
          />
        </div>
        <div
          className="ss-ba-layer ss-ba-before"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          aria-hidden="true"
        >
          <LayoutPlan
            lengthCm={lengthCm}
            widthCm={widthCm}
            clearanceCm={clearanceCm}
            mode="before"
            label={`Ruang kosong Before ${lengthCm} kali ${widthCm} sentimeter`}
          />
        </div>

        <span className="ss-ba-tag ss-ba-tag-before" style={{ opacity: position > 14 ? 1 : 0.35 }}>
          Before
        </span>
        <span className="ss-ba-tag ss-ba-tag-after" style={{ opacity: position < 86 ? 1 : 0.35 }}>
          After
        </span>

        <div
          className="ss-ba-divider"
          style={{ "--ba-position": position } as CSSProperties}
          aria-hidden="true"
        >
          <span className="ss-ba-handle">
            <ChevronsLeftRight size={18} />
          </span>
        </div>

        <input
          className="ss-ba-range"
          type="range"
          min={0}
          max={100}
          step={1}
          value={position}
          onChange={(event) => {
            setAnimating(false);
            setPosition(Number(event.target.value));
          }}
          onPointerDown={() => setAnimating(false)}
          aria-label="Geser untuk membandingkan tata letak Before dan After"
          aria-valuetext={`${position}% Before, ${100 - position}% After`}
          disabled={!hasAfter || items.length === 0}
        />
      </div>

      <div className="ss-ba-controls">
        <div className="ss-ba-presets" role="group" aria-label="Pilih tampilan denah">
          <button type="button" aria-pressed={position === 100} onClick={() => snapTo(100)}>
            Before
          </button>
          <button type="button" aria-pressed={position === 50} onClick={() => snapTo(50)}>
            Bandingkan
          </button>
          <button type="button" aria-pressed={position === 0} onClick={() => snapTo(0)}>
            After
          </button>
        </div>
        <span className="meta">Geser untuk membandingkan</span>
      </div>
    </div>
  );
}
