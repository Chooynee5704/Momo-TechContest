import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["172.28.80.117"],
  serverExternalPackages: ["telegram"],
};

export default nextConfig;
