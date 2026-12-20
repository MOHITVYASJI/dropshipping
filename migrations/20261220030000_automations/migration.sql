CREATE TABLE "Automation" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL DEFAULT '',
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "trigger" TEXT NOT NULL DEFAULT '',
  "triggerConfig" JSONB,
  "conditions" JSONB,
  "actions" JSONB,
  "delayMinutes" INTEGER DEFAULT 0,
  "cursor" TIMESTAMP(3),
  "runCount" INTEGER DEFAULT 0,
  "lastRunAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Automation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AutomationRun" (
  "id" TEXT NOT NULL,
  "automation" TEXT,
  "dedupe" TEXT NOT NULL DEFAULT '',
  "entityId" TEXT NOT NULL DEFAULT '',
  "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "detail" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AutomationRun_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AutomationRun_dedupe_key" ON "AutomationRun"("dedupe");
CREATE INDEX "AutomationRun_automation_idx" ON "AutomationRun"("automation");
CREATE INDEX "AutomationRun_status_idx" ON "AutomationRun"("status");

ALTER TABLE "AutomationRun" ADD CONSTRAINT "AutomationRun_automation_fkey" FOREIGN KEY ("automation") REFERENCES "Automation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
