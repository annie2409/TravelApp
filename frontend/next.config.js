/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,
  images: {
    domains: ['maps.googleapis.com', 'lh3.googleusercontent.com'],
  },
};

module.exports = nextConfig;
