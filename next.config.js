/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [],
  },
  serverExternalPackages: ["sharp", "@prisma/client"],
};

module.exports = nextConfig;