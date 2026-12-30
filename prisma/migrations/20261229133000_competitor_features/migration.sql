-- FreshSlot competitor parity: postal code zones + store-wide pause mode.

ALTER TABLE "DeliverySchedule" ADD COLUMN "postalCodeMode" TEXT NOT NULL DEFAULT 'off';
ALTER TABLE "DeliverySchedule" ADD COLUMN "postalCodes" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "DeliverySchedule" ADD COLUMN "postalCodeMessage" TEXT NOT NULL DEFAULT '';

ALTER TABLE "ShopSettings" ADD COLUMN "pauseOrdersUntil" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ShopSettings" ADD COLUMN "pauseMessage" TEXT NOT NULL DEFAULT '';
