ALTER TABLE "User" ADD COLUMN "phoneVerified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "verifiedPhone" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "phoneVerifiedAt" TIMESTAMP(3),
  ADD COLUMN "googleId" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "otpHash" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "otpExpiresAt" TIMESTAMP(3),
  ADD COLUMN "otpAttempts" INTEGER DEFAULT 0;

-- Cashfree shows at checkout only once CASHFREE_APP_ID and CASHFREE_SECRET_KEY are set
INSERT INTO "PaymentProvider" ("id","name","code","isInstalled","createPaymentFunction","capturePaymentFunction","refundPaymentFunction","getPaymentStatusFunction","generatePaymentLinkFunction","handleWebhookFunction")
VALUES ('pp_cashfree_bazzimar','Cashfree','pp_cashfree_cashfree',true,'cashfree','cashfree','cashfree','cashfree','cashfree','cashfree')
ON CONFLICT ("code") DO NOTHING;
INSERT INTO "_PaymentProvider_regions" ("A","B")
SELECT p."id", r."id" FROM "PaymentProvider" p CROSS JOIN "Region" r WHERE p."code" = 'pp_cashfree_cashfree'
ON CONFLICT DO NOTHING;
