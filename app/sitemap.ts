import type { MetadataRoute } from "next";
import { keystoneContext } from "@/features/keystone/context";
import { siteOrigin } from "@/features/seo/origin";

export const dynamic = "force-dynamic";

// Every public page search engines should know: home, listing pages, published products, collections and content pages.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await siteOrigin();
  const p = (keystoneContext.sudo() as any).prisma;
  const [products, collections, pages] = await Promise.all([
    p.product.findMany({ where: { status: "published" }, select: { handle: true, updatedAt: true }, take: 5000 }),
    p.productCollection.findMany({ select: { handle: true, updatedAt: true }, take: 1000 }),
    p.contentPage.findMany({ where: { visible: true }, select: { handle: true, updatedAt: true }, take: 500 }),
  ]);
  const at = (path: string, lastModified?: Date, priority = 0.6) => ({ url: `${origin}${path}`, lastModified, priority });
  return [
    at("/", undefined, 1),
    at("/categories", undefined, 0.7),
    at("/play", undefined, 0.5),
    at("/sell", undefined, 0.5),
    ...collections.map((c: any) => at(`/collections/${c.handle}`, c.updatedAt, 0.8)),
    ...products.map((x: any) => at(`/products/${x.handle}`, x.updatedAt, 0.9)),
    ...pages.map((x: any) => at(`/pages/${x.handle}`, x.updatedAt, 0.4)),
  ];
}
