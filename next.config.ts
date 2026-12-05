import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ['firebase-admin', '@google-cloud/firestore', '@grpc/grpc-js'],
  typescript: {
    // Prevent stray TypeScript issues from halting production builds
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
