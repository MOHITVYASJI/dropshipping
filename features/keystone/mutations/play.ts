import { GraphQLError } from "graphql";

const refused = (message: string) => new GraphQLError(message, { extensions: { code: "PLAY_REFUSED" } });
const userOf = (context: any): string => {
  const id = context.session?.itemId;
  if (!id) throw refused("Sign in first");
  return id;
};

const COMMENTS_PER_HOUR = 20;

// Like on, like off. shortcut: findFirst+create can double-count two taps in the same millisecond; add a unique index if that shows up.
export async function toggleReelLike(_: any, { reelId }: { reelId: string }, context: any) {
  const userId = userOf(context);
  const prisma = context.sudo().prisma;
  const reel = await prisma.reel.findFirst({ where: { id: reelId, visible: true }, select: { id: true } });
  if (!reel) throw refused("Reel not found");
  const existing = await prisma.reelLike.findFirst({ where: { reelId, userId }, select: { id: true } });
  if (existing) await prisma.reelLike.delete({ where: { id: existing.id } });
  else await prisma.reelLike.create({ data: { reelId, userId } });
  return { liked: !existing, count: await prisma.reelLike.count({ where: { reelId } }) };
}

export async function addReelComment(_: any, { reelId, text }: { reelId: string; text: string }, context: any) {
  const userId = userOf(context);
  const clean = text.trim();
  if (!clean || clean.length > 500) throw refused("Write a comment of up to 500 characters");
  const prisma = context.sudo().prisma;
  const [reel, user, recent] = await Promise.all([
    prisma.reel.findFirst({ where: { id: reelId, visible: true }, select: { id: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.reelComment.count({ where: { userId, createdAt: { gt: new Date(Date.now() - 3600_000) } } }),
  ]);
  if (!reel) throw refused("Reel not found");
  if (recent >= COMMENTS_PER_HOUR) throw refused("Too many comments, try again later");
  const comment = await prisma.reelComment.create({
    // First name only: comments are public.
    data: { reelId, userId, text: clean, authorName: (user?.name || "Customer").trim().split(/\s+/)[0] },
  });
  return { id: comment.id, authorName: comment.authorName, text: comment.text, createdAt: comment.createdAt };
}

export async function toggleWishlist(_: any, { productId }: { productId: string }, context: any) {
  const userId = userOf(context);
  const prisma = context.sudo().prisma;
  const product = await prisma.product.findFirst({ where: { id: productId, status: "published" }, select: { id: true } });
  if (!product) throw refused("Product not found");
  const existing = await prisma.wishlistItem.findFirst({ where: { userId, productId }, select: { id: true } });
  if (existing) await prisma.wishlistItem.delete({ where: { id: existing.id } });
  else await prisma.wishlistItem.create({ data: { userId, productId } });
  return !existing;
}

/** What the signed-in visitor has liked and saved, so the page can colour the hearts. Signed out: empty. */
export async function myPlayState(_: any, { reelIds }: { reelIds?: string[] | null }, context: any) {
  const userId = context.session?.itemId;
  if (!userId) return { signedIn: false, liked: [], wishlist: [] };
  const prisma = context.sudo().prisma;
  const [likes, saved] = await Promise.all([
    reelIds?.length
      ? prisma.reelLike.findMany({ where: { userId, reelId: { in: reelIds.slice(0, 100) } }, select: { reelId: true } })
      : [],
    prisma.wishlistItem.findMany({ where: { userId }, select: { product: { select: { id: true, handle: true } } }, take: 200 }),
  ]);
  return {
    signedIn: true,
    liked: likes.map((l: any) => l.reelId),
    wishlist: saved.map((s: any) => s.product).filter(Boolean),
  };
}

/** Average rating and number of approved reviews per product: {productId: {avg, count}} */
export async function productRatings(_: any, __: any, context: any) {
  const rows = await context.sudo().prisma.productReview.groupBy({
    by: ["productId"],
    where: { status: "approved" },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return Object.fromEntries(
    rows.filter((r: any) => r.productId).map((r: any) => [r.productId, { avg: Math.round((r._avg.rating ?? 0) * 10) / 10, count: r._count._all }]),
  );
}
