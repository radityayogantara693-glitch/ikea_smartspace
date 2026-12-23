import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    // Product photos are bundled locally in public/images/products.
    // IKEA's official CDN is allow-listed for any future remote imagery.
    remotePatterns: [
      { protocol: "https", hostname: "www.ikea.com" },
      { protocol: "https", hostname: "ikea.com" },
    ],
  },
};

export default nextConfig;
