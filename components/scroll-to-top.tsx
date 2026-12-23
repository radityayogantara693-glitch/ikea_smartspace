"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Client-side role changes (e.g. logging in from the tall mobile login page)
 * can leave the viewport scrolled past the start of the destination page.
 * Reset to the top whenever the route changes inside the authenticated shells.
 */
export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);

  return null;
}
