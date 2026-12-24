import type { NextConfig } from "next";

// Uploads are capped at 20 MB in lib/storage.ts; leave headroom for the form around them.
const config: NextConfig = {
  devIndicators: false,
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    serverActions: { bodySizeLimit: "25mb" },
    proxyClientMaxBodySize: "25mb",
  },
};

export default config;
