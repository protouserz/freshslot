-- Align delivery scheduling fields and shop settings with the current Prisma schema.

ALTER TABLE "DeliverySchedule" ADD COLUMN "cutoffTimes" TEXT NOT NULL DEFAULT '{}';
ALTER TABLE "DeliverySchedule" ADD COLUMN "slotCapacity" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "DeliverySchedule" ADD COLUMN "bookingHorizonDays" INTEGER NOT NULL DEFAULT 21;
ALTER TABLE "DeliverySchedule" ADD COLUMN "fulfillmentType" TEXT NOT NULL DEFAULT 'delivery';
ALTER TABLE "DeliverySchedule" ADD COLUMN "locationLabel" TEXT NOT NULL DEFAULT '';
ALTER TABLE "DeliverySchedule" ADD COLUMN "dateOverrides" TEXT NOT NULL DEFAULT '{}';
ALTER TABLE "DeliverySchedule" ADD COLUMN "collectionIds" TEXT NOT NULL DEFAULT '[]';

ALTER TABLE "ScheduledOrder" ADD COLUMN "orderName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ScheduledOrder" ADD COLUMN "customerName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ScheduledOrder" ADD COLUMN "totalPrice" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ScheduledOrder" ADD COLUMN "currencyCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ScheduledOrder" ADD COLUMN "lineItemsSummary" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ScheduledOrder" ADD COLUMN "fulfillmentType" TEXT NOT NULL DEFAULT 'delivery';
ALTER TABLE "ScheduledOrder" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'scheduled';
CREATE INDEX "ScheduledOrder_shop_deliveryDate_status_idx" ON "ScheduledOrder"("shop", "deliveryDate", "status");

ALTER TABLE "ShopSettings" ADD COLUMN "pendingBillingPlan" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ShopSettings" ADD COLUMN "dismissedSetup" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ShopSettings" ADD COLUMN "reviewPrompted" BOOLEAN NOT NULL DEFAULT false;
