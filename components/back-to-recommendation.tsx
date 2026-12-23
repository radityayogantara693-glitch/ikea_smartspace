"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/**
 * Single, clear navigation control for the product detail page.
 * - If the visitor arrived from /recommend (result link or direct referrer),
 *   use router.back() so the previous recommendation history entry is reused.
 * - Otherwise navigate straight to /recommend; the wizard restores the last
 *   snapshot from sessionStorage, or shows the form when no snapshot exists.
 */
export function BackToRecommendation() {
  const router = useRouter();

  function handleBack() {
    if (typeof window === "undefined") {
      router.push("/recommend");
      return;
    }

    let cameFromRecommend = false;
    try {
      cameFromRecommend = new URLSearchParams(window.location.search).get("from") === "recommend";
    } catch {
      cameFromRecommend = false;
    }

    if (!cameFromRecommend && document.referrer) {
      try {
        const referrer = new URL(document.referrer);
        if (referrer.origin === window.location.origin && referrer.pathname.startsWith("/recommend")) {
          cameFromRecommend = true;
        }
      } catch {
        // Ignore malformed referrer and use the safe /recommend fallback.
      }
    }

    if (cameFromRecommend && window.history.length > 1) {
      router.back();
      return;
    }
    router.push("/recommend");
  }

  return (
    <button type="button" className="ss-back-recommend" onClick={handleBack}>
      <ArrowLeft size={16} aria-hidden="true" />
      <span>Kembali</span>
    </button>
  );
}
