import type { SelectedResource } from "../types/schedule";

export type PreviewProduct = {
  title: string;
  url: string | null;
};

export type ResourcePickerItem = {
  id: string;
  title?: string;
  images?: Array<{ originalSrc?: string; altText?: string }>;
  image?: { originalSrc?: string; altText?: string };
};

export function normalizePickerItem(item: ResourcePickerItem): SelectedResource {
  const title = item.title ? String(item.title) : item.id;
  const firstImage = item.images?.[0];
  const imageUrl = firstImage?.originalSrc ?? item.image?.originalSrc;
  const imageAlt = firstImage?.altText ?? item.image?.altText;
  return {
    id: item.id,
    title,
    ...(imageUrl ? { imageUrl, ...(imageAlt ? { imageAlt } : {}) } : {}),
  };
}

export function toProductGid(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return `gid://shopify/Product/${trimmed}`;
  if (/^gid:\/\/shopify\/Product\/\d+$/.test(trimmed)) return trimmed;
  return null;
}

export function toCollectionGid(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return `gid://shopify/Collection/${trimmed}`;
  if (/^gid:\/\/shopify\/Collection\/\d+$/.test(trimmed)) return trimmed;
  return null;
}
