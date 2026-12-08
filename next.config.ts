import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // O site publicado lê os dados deste arquivo (gerado por `npm run site:db`).
  outputFileTracingIncludes: { "/**": ["./data/catalogo.db"] },
  images: {
    // Imagens oficiais das cartas (TCGdex).
    remotePatterns: [new URL("https://assets.tcgdex.net/**")],
  },
  partialPrefetching: true,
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
