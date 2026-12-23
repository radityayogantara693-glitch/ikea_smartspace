import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./smartspace.css";

export const metadata: Metadata = {
  title: {
    default: "IKEA SmartSpace — Find the perfect furniture for your space",
    template: "%s · IKEA SmartSpace",
  },
  description:
    "IKEA SmartSpace merekomendasikan furnitur yang muat, mengecek jarak aman (clearance), dan memvisualisasikan tata letak ruangan Before/After.",
  applicationName: "IKEA SmartSpace",
  authors: [{ name: "IKEA SmartSpace Prototype" }],
  keywords: ["IKEA", "SmartSpace", "rekomendasi furnitur", "clearance", "tata letak ruangan", "fit check"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0058A3",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <a className="skip-link" href="#main">
          Lewati ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
