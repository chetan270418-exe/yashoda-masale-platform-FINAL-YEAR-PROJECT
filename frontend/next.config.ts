import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [72, 75],
    remotePatterns: [],
  },
};

export default nextConfig;
