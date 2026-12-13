import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the HTTPS preview independent of an already running dev server.
  distDir: process.env.DOJO_HTTPS_PREVIEW === "1" ? ".next-https" : ".next",
  devIndicators: false,
  // Do not print one-time authorization codes in the development request log.
  logging: { incomingRequests: { ignore: [/^\/auth\/callback(?:\?|$)/, /^\/\?.*\bcode=/, /^\/(?:app|api)\/analysis/] } },
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];

    return [
      {
        source: "/:path*",
        headers: [{ key: "Strict-Transport-Security", value: "max-age=31536000" }],
      },
    ];
  },
  turbopack: { root: process.cwd() },
  // Keep the repository's hand-written AGENTS.md stable across dev runs.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
