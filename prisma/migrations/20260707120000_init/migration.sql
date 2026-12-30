-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" DATETIME,
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false,
    "refreshToken" TEXT,
    "refreshTokenExpires" DATETIME
);

-- CreateTable
CREATE TABLE "DeliverySchedule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "templateType" TEXT NOT NULL DEFAULT 'custom',
    "timezone" TEXT NOT NULL DEFAULT 'America/New_York',
    "operatingDays" TEXT NOT NULL DEFAULT '[1,2,3,4,5,6]',
    "cutoffTime" TEXT NOT NULL DEFAULT '11:00',
    "sameDayEnabled" BOOLEAN NOT NULL DEFAULT true,
    "prepHours" INTEGER NOT NULL DEFAULT 24,
    "dailyCapacity" INTEGER NOT NULL DEFAULT 50,
    "slotDurationMin" INTEGER NOT NULL DEFAULT 60,
    "slotStartHour" INTEGER NOT NULL DEFAULT 9,
    "slotEndHour" INTEGER NOT NULL DEFAULT 17,
    "blackoutDates" TEXT NOT NULL DEFAULT '[]',
    "productIds" TEXT NOT NULL DEFAULT '[]',
    "productOverrides" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ScheduledOrder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "deliveryDate" TEXT NOT NULL,
    "deliverySlot" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "ShopSettings" (
    "shop" TEXT NOT NULL PRIMARY KEY,
    "billingPlan" TEXT NOT NULL DEFAULT 'free',
    "totalOrdersScheduled" INTEGER NOT NULL DEFAULT 0,
    "onboardingDone" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "DeliverySchedule_shop_status_idx" ON "DeliverySchedule"("shop", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ScheduledOrder_shop_orderId_key" ON "ScheduledOrder"("shop", "orderId");

-- CreateIndex
CREATE INDEX "ScheduledOrder_shop_scheduleId_deliveryDate_idx" ON "ScheduledOrder"("shop", "scheduleId", "deliveryDate");
