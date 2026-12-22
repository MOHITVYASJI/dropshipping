ALTER TYPE "ShopEventTypeType" ADD VALUE 'visit';
ALTER TYPE "ShopEventTypeType" ADD VALUE 'order';

ALTER TABLE "ShopEvent"
  ADD COLUMN "source" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "campaign" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "content" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "placement" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "orderId" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "value" INTEGER;

CREATE INDEX "ShopEvent_campaign_idx" ON "ShopEvent"("campaign");

CREATE TABLE "AdSpend" (
  "id" TEXT NOT NULL,
  "day" DATE NOT NULL,
  "campaign" TEXT NOT NULL DEFAULT '',
  "amountRupees" INTEGER NOT NULL,
  "impressions" INTEGER,
  "clicks" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdSpend_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AdSpend_day_idx" ON "AdSpend"("day");
