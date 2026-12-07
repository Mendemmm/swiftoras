/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permit Next.js development asset requests from the phone on the local LAN.
  // Ports and schemes are intentionally omitted; Next matches hostnames only.
  allowedDevOrigins: ['192.168.1.22'],
  async headers() {
    return [
      {
        source: '/hero-video-1.mp4',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/hero-video-2.mp4',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
