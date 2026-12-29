import type { MetadataRoute } from "next";

// Obrigatório para o export estático (NEXT_OUTPUT=export): gera /manifest.webmanifest no build.
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Expert Flow",
    short_name: "Expert Flow",
    description: "Desenhe processos, calcule custos e compare o cenário Atual com o Proposto, direto no navegador.",
    lang: "pt-BR",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#2563eb",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
