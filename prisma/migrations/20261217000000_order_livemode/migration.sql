-- Separate test-mode from live-mode payments. Every order that exists today was created with test keys.
ALTER TABLE "Order" ADD COLUMN "livemode" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "Order_livemode_createdAt_idx" ON "Order"("livemode", "createdAt");
