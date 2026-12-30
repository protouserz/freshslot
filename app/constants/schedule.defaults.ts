import type {
  FulfillmentType,
  PostalCodeMode,
  TemplateType,
} from "../types/schedule";

export type ScheduleDefaults = {
  templateType: TemplateType;
  timezone: string;
  operatingDays: number[];
  cutoffTime: string;
  cutoffTimes: Record<string, string>;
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
  dateOverrides: Record<string, never>;
  collectionIds: string[];
  postalCodeMode: PostalCodeMode;
  postalCodes: string[];
  postalCodeMessage: string;
};

export const TEMPLATE_DEFAULTS: Record<TemplateType, ScheduleDefaults> = {
  bakery: {
    templateType: "bakery",
    timezone: "America/New_York",
    operatingDays: [1, 2, 3, 4, 5, 6],
    cutoffTime: "11:00",
    cutoffTimes: {},
    sameDayEnabled: true,
    prepHours: 24,
    dailyCapacity: 40,
    slotCapacity: 0,
    slotDurationMin: 60,
    slotStartHour: 8,
    slotEndHour: 18,
    bookingHorizonDays: 21,
    fulfillmentType: "delivery",
    locationLabel: "",
    dateOverrides: {},
    collectionIds: [],
    postalCodeMode: "off",
    postalCodes: [],
    postalCodeMessage: "",
  },
  florist: {
    templateType: "florist",
    timezone: "America/New_York",
    operatingDays: [0, 1, 2, 3, 4, 5, 6],
    cutoffTime: "14:00",
    cutoffTimes: {},
    sameDayEnabled: true,
    prepHours: 12,
    dailyCapacity: 60,
    slotCapacity: 0,
    slotDurationMin: 120,
    slotStartHour: 9,
    slotEndHour: 19,
    bookingHorizonDays: 30,
    fulfillmentType: "delivery",
    locationLabel: "",
    dateOverrides: {},
    collectionIds: [],
    postalCodeMode: "off",
    postalCodes: [],
    postalCodeMessage: "",
  },
  meal_prep: {
    templateType: "meal_prep",
    timezone: "America/New_York",
    operatingDays: [1, 2, 3, 4, 5],
    cutoffTime: "18:00",
    cutoffTimes: {},
    sameDayEnabled: false,
    prepHours: 48,
    dailyCapacity: 30,
    slotCapacity: 0,
    slotDurationMin: 60,
    slotStartHour: 10,
    slotEndHour: 20,
    bookingHorizonDays: 14,
    fulfillmentType: "pickup",
    locationLabel: "Main kitchen pickup window",
    dateOverrides: {},
    collectionIds: [],
    postalCodeMode: "off",
    postalCodes: [],
    postalCodeMessage: "",
  },
  custom: {
    templateType: "custom",
    timezone: "America/New_York",
    operatingDays: [1, 2, 3, 4, 5, 6],
    cutoffTime: "11:00",
    cutoffTimes: {},
    sameDayEnabled: true,
    prepHours: 24,
    dailyCapacity: 50,
    slotCapacity: 0,
    slotDurationMin: 60,
    slotStartHour: 9,
    slotEndHour: 17,
    bookingHorizonDays: 21,
    fulfillmentType: "delivery",
    locationLabel: "",
    dateOverrides: {},
    collectionIds: [],
    postalCodeMode: "off",
    postalCodes: [],
    postalCodeMessage: "",
  },
};
