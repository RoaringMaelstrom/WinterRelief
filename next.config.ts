import type { NextConfig } from "next"

// Flask API base URL. The browser never calls it directly: every /api/* request
// to Next is proxied there, so the Flask session cookie stays first-party.
const API_URL = process.env.API_URL ?? "http://127.0.0.1:5000"

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }]
  },
}

export default nextConfig
