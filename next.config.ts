import type { NextConfig } from "next";

// Fixa a raiz do projeto: outro package-lock.json em uma pasta acima confundia o Next.
// NEXT_DIST_DIR permite compilar os testes de tela em outra pasta (ex. .next-e2e) sem
// mexer no build servido por `npm start`.
// NEXT_OUTPUT=export gera um site estático em out/ (hospedagem sem Node: Vercel, Apache etc.).
// Nesse modo o Next não aplica headers(): os mesmos cabeçalhos de segurança vão na configuração do host (vercel.json ou .htaccess).
const isStaticExport = process.env.NEXT_OUTPUT === "export";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(isStaticExport ? { output: "export" as const } : { async headers() {
    const dev = process.env.NODE_ENV === "development";
    const csp = [
      "default-src 'self'",
      "img-src 'self' data: blob:",
      `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      `connect-src 'self' https://openrouter.ai${dev ? " ws: wss:" : ""}`,
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ");
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: csp },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
    ] }];
  } }),
  outputFileTracingRoot: __dirname,
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
};
export default nextConfig;
