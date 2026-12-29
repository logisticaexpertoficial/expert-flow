import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// Obrigatório no site estático (NEXT_OUTPUT=export).
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/app", "/relatorio", "/compartilhar"].map((rota) => ({ url: `${SITE}${rota}` }));
}
