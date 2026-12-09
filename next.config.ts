import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Product images from the commercetools sample data (Merchant Center uploads).
    // Only this path is allowed, so <Image> can't be used to resize arbitrary sites.
    remotePatterns: [new URL("https://storage.googleapis.com/merchant-center-europe/**")],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
