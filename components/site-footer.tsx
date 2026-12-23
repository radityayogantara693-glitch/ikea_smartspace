import Link from "next/link";
import { Brand } from "./brand";

const LINKS = [
  { href: "/recommend", label: "SmartSpace" },
  { href: "/products", label: "Products" },
  { href: "/wishlist", label: "Favorit" },
  { href: "/login", label: "Masuk" },
  { href: "/admin", label: "Panel Admin" },
];

export function SiteFooter({ requireAuth = false }: { requireAuth?: boolean }) {
  const gatedHref = (href: string) =>
    requireAuth && href !== "/" && href !== "/login" && href !== "/register"
      ? `/login?next=${encodeURIComponent(href)}`
      : href;

  return (
    <footer className="ss-footer">
      <div className="container">
        <div className="ss-footer-top">
          <Brand />
          <nav className="ss-footer-links" aria-label="Tautan footer">
            {LINKS.map((link) => (
              <Link key={link.href} href={gatedHref(link.href)}>
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        <p className="ss-footer-legal">
          © 2026 IKEA SmartSpace Prototype · Data dummy, bukan situs resmi IKEA.
        </p>
      </div>
    </footer>
  );
}
