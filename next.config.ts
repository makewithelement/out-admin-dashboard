import type { NextConfig } from "next";

const authCacheHeaders = [
  {
    key: "Cache-Control",
    value: "private, no-cache, no-store, must-revalidate, max-age=0",
  },
  { key: "Expires", value: "0" },
  { key: "Pragma", value: "no-cache" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/login", headers: authCacheHeaders },
      { source: "/access-denied", headers: authCacheHeaders },
      { source: "/dashboard/:path*", headers: authCacheHeaders },
    ];
  },
};

export default nextConfig;
