import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Migrations are read from disk at runtime; ship them with every server route.
  outputFileTracingIncludes: { "/**": ["./drizzle/**/*"] },
  cacheComponents: true,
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
