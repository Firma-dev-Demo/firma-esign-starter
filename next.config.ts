import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // create-next-app turns on Cache Components. On Cloudflare Workers (OpenNext 1.21) every
  // rendered page then hung until the runtime cancelled it, and OpenNext warns that Cache
  // Components are "not fully supported on Cloudflare yet". Every page here is per-request
  // anyway (connection(), params), so it is off.
  cacheComponents: false,
  experimental: {
    serverActions: {
      // Server actions accept 1 MB by default, too small for a contract PDF (Part 2).
      // 4 MB of file becomes about 5.4 MB of base64, under Firma.dev's ~6 MB request limit.
      bodySizeLimit: "4mb",
    },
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
