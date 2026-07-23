/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath: '/wandersync',
  images: {
    domains: ['maps.googleapis.com', 'lh3.googleusercontent.com'],
  },
};

module.exports = nextConfig;
