import type { ProductOverrides } from "../types/schedule";

export type TargetingFeatures = {
  productIds: string[];
  collectionIds: string[];
  productOverrides: ProductOverrides;
};

function sorted(values: string[]): string[] {
  return [...new Set(values)].sort();
}

function sameSet(a: string[], b: string[]) {
  const left = sorted(a);
  const right = sorted(b);
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function normalizedOverrides(overrides: ProductOverrides) {
  return Object.entries(overrides)
    .map(
      ([id, value]) =>
        [
          id,
          JSON.stringify({
            prepHours: value.prepHours ?? null,
            cutoffTime: value.cutoffTime ?? null,
            availableDays: [...(value.availableDays ?? [])].sort(
              (a, b) => a - b,
            ),
            disabled: value.disabled === true,
          }),
        ] as const,
    )
    .sort(([a], [b]) => a.localeCompare(b));
}

export function sameTargeting(
  a: TargetingFeatures,
  b: TargetingFeatures,
): boolean {
  if (!sameSet(a.productIds, b.productIds)) return false;
  if (!sameSet(a.collectionIds, b.collectionIds)) return false;
  const left = normalizedOverrides(a.productOverrides);
  const right = normalizedOverrides(b.productOverrides);
  return (
    left.length === right.length &&
    left.every(
      ([id, signature], index) =>
        right[index][0] === id && right[index][1] === signature,
    )
  );
}
