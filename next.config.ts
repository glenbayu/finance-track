import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here - triggered restart */
  experimental: {
    agentUpgrade: "security",
  },
};

export default nextConfig;
