CREATE TYPE "ShopEventTypeType" AS ENUM ('view', 'cart', 'search');

CREATE TABLE "ShopEvent" (
  "id" TEXT NOT NULL,
  "type" "ShopEventTypeType" NOT NULL,
  "productId" TEXT NOT NULL DEFAULT '',
  "query" TEXT NOT NULL DEFAULT '',
  "results" INTEGER,
  "sid" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ShopEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ShopEvent_type_idx" ON "ShopEvent"("type");
CREATE INDEX "ShopEvent_productId_idx" ON "ShopEvent"("productId");
