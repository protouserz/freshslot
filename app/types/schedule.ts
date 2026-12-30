export type TemplateType = "bakery" | "florist" | "meal_prep" | "custom";

export const TEMPLATE_TYPES = new Set<TemplateType>([
  "bakery",
  "florist",
  "meal_prep",
  "custom",
]);

export type FulfillmentType = "delivery" | "pickup" | "shipping";

export const FULFILLMENT_TYPES = new Set<FulfillmentType>([
  "delivery",
  "pickup",
  "shipping",
]);

export type PostalCodeMode = "off" | "allow" | "block";

export const POSTAL_CODE_MODES = new Set<PostalCodeMode>([
  "off",
  "allow",
  "block",
]);

export type DateOverride = {
  closed?: boolean;
  capacity?: number;
  cutoffTime?: string;
  note?: string;
};

export type DateOverrides = Record<string, DateOverride>;

export type CutoffTimes = Record<string, string>;

export type ProductOverride = {
  /** Minimum lead time in hours for this product. */
  prepHours?: number;
  /** Override the schedule cutoff time for orders containing this product. */
  cutoffTime?: string;
  /** Limit this product to specific weekdays (0 = Sun … 6 = Sat). */
  availableDays?: number[];
  /** Hide the storefront picker for this product. */
  disabled?: boolean;
};

export type ProductOverrides = Record<string, ProductOverride>;

export type DeliveryScheduleInput = {
  title: string;
  status: "draft" | "active";
  templateType: TemplateType;
  timezone: string;
  operatingDays: number[];
  cutoffTime: string;
  cutoffTimes: CutoffTimes;
  sameDayEnabled: boolean;
  prepHours: number;
  dailyCapacity: number;
  slotCapacity: number;
  slotDurationMin: number;
  slotStartHour: number;
  slotEndHour: number;
  bookingHorizonDays: number;
  fulfillmentType: FulfillmentType;
  locationLabel: string;
  blackoutDates: string[];
  dateOverrides: DateOverrides;
  productIds: string[];
  collectionIds: string[];
  productOverrides: ProductOverrides;
  postalCodeMode: PostalCodeMode;
  postalCodes: string[];
  postalCodeMessage: string;
};

export type SerializedSchedule = DeliveryScheduleInput & {
  id: string;
  shop: string;
  createdAt: Date;
  updatedAt: Date;
};

export type SelectedResource = {
  id: string;
  title: string;
  imageUrl?: string;
  imageAlt?: string;
};

export type ScheduleView = "upcoming" | "today" | "all" | "cancelled";

export type BookingSnapshot = {
  total: number;
  bySlot: Record<string, number>;
};

export type BookingsByDate = Record<string, BookingSnapshot>;
