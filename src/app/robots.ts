import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// Obrigatório no site estático (NEXT_OUTPUT=export).
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE}/sitemap.xml` };
}
