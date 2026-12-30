import type { SerializedSchedule, TemplateType } from "../types/schedule";
import { TEMPLATE_DEFAULTS } from "./schedule.defaults";

export function buildPreviewSchedule(
  templateType: TemplateType,
  overrides: Partial<SerializedSchedule> = {},
): SerializedSchedule {
  const defaults = TEMPLATE_DEFAULTS[templateType];
  return {
    id: "preview",
    shop: "preview",
    title: "Local delivery",
    status: "active",
    blackoutDates: [],
    productIds: [],
    productOverrides: {},
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...defaults,
    cutoffTimes: { ...defaults.cutoffTimes },
    dateOverrides: { ...defaults.dateOverrides },
    collectionIds: [...defaults.collectionIds],
    ...overrides,
  };
}
