import type { Metadata } from "next";
import { Heart } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { WishlistGrid } from "@/components/wishlist-grid";
import { getSession } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Favorit",
  description: "Produk furnitur IKEA yang Anda simpan untuk dibandingkan dan dilihat detailnya nanti.",
};

export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const [session, store] = await Promise.all([getSession(), getStore()]);
  const products = await store.listProducts();

  return (
    <>
      <SiteHeader session={session ? { role: session.role, name: session.name, email: session.email } : null} />
      <main id="main" tabIndex={-1} className="ss-wishlist-page">
        <div className="container stack-l">
          <div className="ss-wishlist-head">
            <span className="ss-wishlist-head-icon" aria-hidden="true">
              <Heart size={26} fill="currentColor" />
            </span>
            <div>
              <h1 className="display display-lg">Favorit Saya</h1>
              <p className="ss-page-sub">Produk yang Anda simpan untuk nanti.</p>
            </div>
          </div>
          <WishlistGrid products={products} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
