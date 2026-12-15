import { GraphQLError } from "graphql";
import { sendTelegram } from "../lib/telegram";

const refused = (message: string) => new GraphQLError(message, { extensions: { code: "REVIEW_REFUSED" } });

async function submitProductReview(
  root: any,
  { productId, rating, title, comment }: { productId: string; rating: number; title: string; comment?: string | null },
  context: any
) {
  const userId = context.session?.itemId;
  if (!userId) throw refused("Sign in to write a review");
  const cleanTitle = title.trim();
  const cleanComment = (comment || "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw refused("Choose a rating from 1 to 5");
  if (!cleanTitle || cleanTitle.length > 120) throw refused("Add a title of up to 120 characters");
  if (cleanComment.length > 2000) throw refused("Keep the review under 2000 characters");

  const prisma = context.sudo().prisma;
  const [product, user, existing] = await Promise.all([
    prisma.product.findUnique({ where: { id: productId }, select: { id: true, title: true, status: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, hasAccount: true } }),
    prisma.productReview.findFirst({ where: { userId, productId }, select: { id: true } }),
  ]);
  if (!product || product.status !== "published") throw refused("Product not found");
  if (!user) throw refused("Sign in to write a review");
  if (existing) throw refused("You have already reviewed this product");

  const variants = await prisma.productVariant.findMany({ where: { productId }, select: { id: true } });
  const bought = await prisma.order.findFirst({
    where: {
      userId,
      status: { not: "canceled" },
      lineItems: { some: { productVariantId: { in: variants.map((variant: any) => variant.id) } } },
    },
    select: { id: true },
  });

  await prisma.productReview.create({
    data: {
      title: cleanTitle,
      comment: cleanComment,
      rating,
      // First name only: the review is public.
      authorName: (user.name || "Customer").trim().split(/\s+/)[0],
      verifiedPurchase: Boolean(bought),
      productId,
      userId,
    },
  });
  void sendTelegram(`New ${rating}-star review on ${product.title} is waiting for your approval.`);
  return true;
}

export default submitProductReview;
