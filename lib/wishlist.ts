"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "smartspace_wishlist_v1";
const SYNC_EVENT = "smartspace:wishlist";

function readWishlist(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((value): value is string => typeof value === "string")));
  } catch {
    return [];
  }
}

function writeWishlist(ids: string[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Storage can be unavailable in private mode; state still updates for this tab.
  }
  window.dispatchEvent(new Event(SYNC_EVENT));
}

export function useWishlist() {
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setIds(readWishlist());
      setReady(true);
    };
    sync();
    window.addEventListener(SYNC_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SYNC_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggle = useCallback((id: string) => {
    const current = readWishlist();
    const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
    writeWishlist(next);
    setIds(next);
  }, []);

  const remove = useCallback((id: string) => {
    const next = readWishlist().filter((item) => item !== id);
    writeWishlist(next);
    setIds(next);
  }, []);

  const clear = useCallback(() => {
    writeWishlist([]);
    setIds([]);
  }, []);

  return {
    ids,
    ready,
    count: ids.length,
    has: (id: string) => ids.includes(id),
    toggle,
    remove,
    clear,
  };
}
