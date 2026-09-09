import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.129.52.190", "127.0.0.1", "localhost"],
  cacheComponents: true,
};

export default nextConfig;
