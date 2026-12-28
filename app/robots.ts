import type { MetadataRoute } from "next";
import { siteOrigin } from "@/features/seo/origin";

export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    // Private or thin pages stay out of Google: dashboard, API, signed-in pages, cart/checkout, search results
    rules: { userAgent: "*", allow: ["/", "/api/media/", "/api/theme/media/"], disallow: ["/dashboard", "/api", "/oauth", "/account", "/cart", "/checkout", "/order", "/search", "/*?*after="] },
    sitemap: `${await siteOrigin()}/sitemap.xml`,
  };
}
