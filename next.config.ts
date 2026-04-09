import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/dashboard/agent/resources",
        destination: "/dashboard/agent/knowledge",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
