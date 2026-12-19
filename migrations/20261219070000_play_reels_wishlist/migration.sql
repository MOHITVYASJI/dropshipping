CREATE TABLE "Reel" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL DEFAULT '',
  "videoUrl" TEXT NOT NULL DEFAULT '',
  "thumbnail" TEXT NOT NULL DEFAULT '',
  "productUrl" TEXT NOT NULL DEFAULT '',
  "caption" TEXT NOT NULL DEFAULT '',
  "instagramLikes" INTEGER DEFAULT 0,
  "facebookLikes" INTEGER DEFAULT 0,
  "youtubeLikes" INTEGER DEFAULT 0,
  "sortOrder" INTEGER DEFAULT 0,
  "visible" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Reel_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReelLike" (
  "id" TEXT NOT NULL,
  "reel" TEXT,
  "user" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReelLike_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReelComment" (
  "id" TEXT NOT NULL,
  "text" TEXT NOT NULL DEFAULT '',
  "authorName" TEXT NOT NULL DEFAULT '',
  "visible" BOOLEAN NOT NULL DEFAULT true,
  "reel" TEXT,
  "user" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReelComment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WishlistItem" (
  "id" TEXT NOT NULL,
  "user" TEXT,
  "product" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WishlistItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ReelLike_reel_idx" ON "ReelLike"("reel");
CREATE INDEX "ReelLike_user_idx" ON "ReelLike"("user");
CREATE INDEX "ReelComment_reel_idx" ON "ReelComment"("reel");
CREATE INDEX "ReelComment_user_idx" ON "ReelComment"("user");
CREATE INDEX "WishlistItem_user_idx" ON "WishlistItem"("user");
CREATE INDEX "WishlistItem_product_idx" ON "WishlistItem"("product");

ALTER TABLE "ReelLike" ADD CONSTRAINT "ReelLike_reel_fkey" FOREIGN KEY ("reel") REFERENCES "Reel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReelLike" ADD CONSTRAINT "ReelLike_user_fkey" FOREIGN KEY ("user") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReelComment" ADD CONSTRAINT "ReelComment_reel_fkey" FOREIGN KEY ("reel") REFERENCES "Reel"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReelComment" ADD CONSTRAINT "ReelComment_user_fkey" FOREIGN KEY ("user") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_user_fkey" FOREIGN KEY ("user") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "WishlistItem" ADD CONSTRAINT "WishlistItem_product_fkey" FOREIGN KEY ("product") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
