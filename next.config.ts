import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/sanzo-color-scanner",
  assetPrefix: "/sanzo-color-scanner",
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
};

export default nextConfig;
