"use client";

import { useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import { useWishlist } from "@/lib/wishlist";

export function FavoriteButton({
  productId,
  productName,
  variant = "button",
  className = "",
}: {
  productId: string;
  productName?: string;
  variant?: "button" | "icon" | "compact";
  className?: string;
}) {
  const wishlist = useWishlist();
  const active = wishlist.has(productId);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [popTick, setPopTick] = useState(0);
  const label = productName
    ? `${active ? "Hapus" : "Simpan"} ${productName} ${active ? "dari" : "ke"} Favorit`
    : active
      ? "Hapus dari favorit"
      : "Simpan ke favorit";

  // Re-trigger the CSS pop on every click without disabling the button or
  // remounting it (focus and keyboard activation stay intact). The effect runs
  // after React commits the active/inactive className, so the pop class sticks.
  useEffect(() => {
    if (popTick === 0) return;
    const el = buttonRef.current;
    if (!el) return;
    el.classList.remove("is-popping");
    void el.offsetWidth;
    el.classList.add("is-popping");
  }, [popTick]);

  function handleClick() {
    wishlist.toggle(productId);
    setPopTick((tick) => tick + 1);
  }

  function clearPop() {
    buttonRef.current?.classList.remove("is-popping");
  }

  if (variant === "icon") {
    return (
      <button
        ref={buttonRef}
        type="button"
        className={`ss-heart-btn ${active ? "is-active" : ""} ${className}`}
        aria-label={label}
        aria-pressed={active}
        title={active ? "Hapus dari favorit" : "Simpan ke favorit"}
        onClick={handleClick}
        onAnimationEnd={clearPop}
      >
        <Heart size={18} aria-hidden="true" fill={active ? "currentColor" : "none"} />
      </button>
    );
  }

  if (variant === "compact") {
    return (
      <button
        ref={buttonRef}
        type="button"
        className={`ss-fav-btn ss-fav-compact ${active ? "is-active" : ""} ${className}`}
        aria-pressed={active}
        aria-label={label}
        onClick={handleClick}
        onAnimationEnd={clearPop}
      >
        <Heart size={15} aria-hidden="true" fill={active ? "currentColor" : "none"} />
        <span>{active ? "Tersimpan di Favorit" : "Simpan ke Favorit"}</span>
      </button>
    );
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`ss-fav-btn ${active ? "is-active" : ""} ${className}`}
      aria-pressed={active}
      onClick={handleClick}
      onAnimationEnd={clearPop}
    >
      <Heart size={17} aria-hidden="true" fill={active ? "currentColor" : "none"} />
      <span>{active ? "Tersimpan di Favorit" : "Simpan ke Favorit"}</span>
    </button>
  );
}
