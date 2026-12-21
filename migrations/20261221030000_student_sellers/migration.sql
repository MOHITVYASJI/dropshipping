CREATE TYPE "SellerStatusType" AS ENUM ('pending', 'approved', 'suspended');

CREATE TABLE "Seller" (
  "id" TEXT NOT NULL,
  "displayName" TEXT NOT NULL DEFAULT '',
  "user" TEXT,
  "status" "SellerStatusType" NOT NULL DEFAULT 'pending',
  "commissionPercent" INTEGER NOT NULL DEFAULT 10,
  "bio" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "upiId" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Seller_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SellerPayout" (
  "id" TEXT NOT NULL,
  "seller" TEXT,
  "amountRupees" INTEGER NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SellerPayout_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SellerShipment" (
  "id" TEXT NOT NULL,
  "seller" TEXT,
  "lineItemId" TEXT NOT NULL DEFAULT '',
  "carrier" TEXT NOT NULL DEFAULT '',
  "trackingNumber" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SellerShipment_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Product" ADD COLUMN "sellerName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN "seller" TEXT;

CREATE UNIQUE INDEX "SellerShipment_lineItemId_key" ON "SellerShipment"("lineItemId");
CREATE INDEX "Seller_user_idx" ON "Seller"("user");
CREATE INDEX "SellerPayout_seller_idx" ON "SellerPayout"("seller");
CREATE INDEX "SellerShipment_seller_idx" ON "SellerShipment"("seller");
CREATE INDEX "Product_seller_idx" ON "Product"("seller");

ALTER TABLE "Seller" ADD CONSTRAINT "Seller_user_fkey" FOREIGN KEY ("user") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SellerPayout" ADD CONSTRAINT "SellerPayout_seller_fkey" FOREIGN KEY ("seller") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SellerShipment" ADD CONSTRAINT "SellerShipment_seller_fkey" FOREIGN KEY ("seller") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Product" ADD CONSTRAINT "Product_seller_fkey" FOREIGN KEY ("seller") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;
