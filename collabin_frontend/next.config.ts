import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const backendInternal = process.env.BACKEND_INTERNAL_URL;
    if (!backendInternal) return [];
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backendInternal.replace(/\/$/, "")}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
