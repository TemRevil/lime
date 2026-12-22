import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Keep the Postgres driver out of the bundle: it is a native-ish server package loaded at runtime.
  serverExternalPackages: ["pg"],
  // Tailwind utilities for the standalone ScrollStack component. Only .css files go through this loader.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
};

export default nextConfig;
