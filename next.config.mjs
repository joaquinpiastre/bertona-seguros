/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { formats: ["image/avif", "image/webp"] },
  // Los formularios con archivos pasan por Vercel (límite de 4,5 MB por solicitud).
  // Un solo dominio: bertonaseguros.com. La dirección vieja de Vercel y www apuntan acá.
  async redirects() {
    return [
      { source: "/:path*", has: [{ type: "host", value: "bertona-seguros.vercel.app" }], destination: "https://bertonaseguros.com/:path*", permanent: true },
      { source: "/:path*", has: [{ type: "host", value: "www.bertonaseguros.com" }], destination: "https://bertonaseguros.com/:path*", permanent: true },
    ];
  },
  experimental: { serverActions: { bodySizeLimit: "4.5mb" } },
  // No anunciar con qué está hecho el sitio.
  poweredByHeader: false,
  // Encabezados de seguridad en todas las páginas: nadie puede meter el sitio dentro de un marco en otra web (robo de clics en el panel
  // o en la cuenta del cliente), el navegador no "adivina" tipos de archivo y no se comparte la dirección completa con otros sitios.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        ],
      },
    ];
  },
};
export default nextConfig;
