-- Store details shown on the storefront, editable from the dashboard
ALTER TABLE "Store"
  ADD COLUMN "announcement" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "theme" TEXT NOT NULL DEFAULT 'classic',
  ADD COLUMN "supportEmail" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "contactName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "whatsapp" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "contactNameAlt" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "whatsappAlt" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "businessAddress" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "instagramUrl" TEXT NOT NULL DEFAULT '';

-- Product reviews, approved by staff before they are public
CREATE TYPE "ProductReviewStatusType" AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE "ProductReview" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL DEFAULT '',
  "comment" TEXT NOT NULL DEFAULT '',
  "rating" INTEGER NOT NULL,
  "status" "ProductReviewStatusType" NOT NULL DEFAULT 'pending',
  "authorName" TEXT NOT NULL DEFAULT '',
  "verifiedPurchase" BOOLEAN NOT NULL DEFAULT false,
  "product" TEXT,
  "user" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductReview_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProductReview_product_idx" ON "ProductReview"("product");
CREATE INDEX "ProductReview_user_idx" ON "ProductReview"("user");

ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_product_fkey"
  FOREIGN KEY ("product") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_user_fkey"
  FOREIGN KEY ("user") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
