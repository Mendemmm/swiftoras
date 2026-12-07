/** @type {import('next').NextConfig} */
const nextConfig = {
  // Permit Next.js development asset requests from the phone on the local LAN.
  // Ports and schemes are intentionally omitted; Next matches hostnames only.
  allowedDevOrigins: ['192.168.1.22'],
};

export default nextConfig;
