import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  webpack: (config, { isServer }) => {
    // Add aliases to prevent bundling of React Native dependencies requested by alaSQL
    config.resolve.alias = {
      ...config.resolve.alias,
      "react-native": false,
      "react-native-fs": false,
      "react-native-fetch-blob": false,
    };

    if (!isServer) {
      // Fallback for standard Node packages
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        os: false,
        child_process: false,
        net: false,
        tls: false,
      };
    }
    return config;
  },
};

export default nextConfig;
