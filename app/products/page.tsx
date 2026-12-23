import type { Metadata } from "next";
import { ProductBrowser } from "@/components/product-browser";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSession } from "@/lib/auth";
import { getStore } from "@/lib/store";

export const metadata: Metadata = {
  title: "Products",
  description: "Jelajahi katalog furnitur IKEA SmartSpace: saring kategori dan gaya, simpan favorit, dan lihat detail.",
};

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const [session, params, store] = await Promise.all([getSession(), searchParams, getStore()]);
  const products = await store.listProducts();
  const rawQ = Array.isArray(params.q) ? params.q[0] : params.q;
  const initialQuery = (rawQ || "").trim().slice(0, 80);

  return (
    <>
      <SiteHeader session={session ? { role: session.role, name: session.name, email: session.email } : null} />
      <main id="main" tabIndex={-1}>
        <div className="page-shell">
          <div className="container stack-l">
            <div className="ss-page-head">
              <div>
                <h1 className="display display-lg">Semua produk</h1>
                <p className="ss-page-sub">{products.length} produk · saring kategori atau gaya.</p>
              </div>
            </div>
            <ProductBrowser initialProducts={products} initialQuery={initialQuery} />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
