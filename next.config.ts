import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  turbopack: { root: process.cwd() },
  // Keep the repository's hand-written AGENTS.md stable across dev runs.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
