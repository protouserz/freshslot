import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 500;
const cache = new Map<string, { expiresAt: number; ids: string[] }>();

export function clearProductCollectionCache(): void {
  cache.clear();
}

/**
 * Resolve the collections a product belongs to for collection-targeted
 * schedules. Results are cached per shop/product for ten minutes.
 */
export async function getProductCollectionIds(
  admin: AdminApiContext | null,
  shop: string,
  productId: string,
  now = Date.now(),
): Promise<string[]> {
  const key = `${shop}:${productId}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.ids;
  }
  if (hit) cache.delete(key);
  if (!admin) return [];

  try {
    const response = await admin.graphql(
      `#graphql
        query FreshSlotProductCollections($id: ID!) {
          product(id: $id) {
            collections(first: 50) {
              nodes {
                id
              }
            }
          }
        }`,
      { variables: { id: productId } },
    );
    const json = (await response.json()) as {
      data?: {
        product?: { collections?: { nodes?: Array<{ id?: string }> } };
      };
    };
    const ids = (json.data?.product?.collections?.nodes ?? [])
      .map((node) => node.id)
      .filter((id): id is string => Boolean(id));

    if (cache.size >= MAX_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(key, { expiresAt: now + CACHE_TTL_MS, ids });
    return ids;
  } catch {
    return [];
  }
}
