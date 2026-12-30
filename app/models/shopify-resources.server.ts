import type { AdminApiContext } from "@shopify/shopify-app-react-router/server";
import type { SelectedResource } from "../types/schedule";
import { toProductGid, type PreviewProduct } from "../utils/resources";

export {
  normalizePickerItem,
  toCollectionGid,
  toProductGid,
} from "../utils/resources";
export type { PreviewProduct } from "../utils/resources";

const NODES_QUERY = `#graphql
  query FreshSlotResourceTitles($ids: [ID!]!) {
    nodes(ids: $ids) {
      ... on Product {
        id
        title
        featuredImage {
          url
          altText
        }
      }
      ... on Collection {
        id
        title
        image {
          url
          altText
        }
      }
    }
  }
`;

type NodesResponse = {
  data?: {
    nodes?: Array<
      | {
          id?: string;
          title?: string;
          featuredImage?: { url?: string; altText?: string | null } | null;
          image?: { url?: string; altText?: string | null } | null;
        }
      | null
    >;
  };
};

export async function fetchResourceTitles(
  admin: AdminApiContext,
  productIds: string[],
  collectionIds: string[],
): Promise<{ products: SelectedResource[]; collections: SelectedResource[] }> {
  const productSet = new Set(productIds);
  const collectionSet = new Set(collectionIds);
  const ids = [...new Set([...productIds, ...collectionIds])];
  const fallback = {
    products: productIds.map((id) => ({ id, title: id })),
    collections: collectionIds.map((id) => ({ id, title: id })),
  };
  if (ids.length === 0) return fallback;

  try {
    const response = await admin.graphql(NODES_QUERY, {
      variables: { ids: ids.slice(0, 250) },
    });
    const json = (await response.json()) as NodesResponse;
    const nodes = json.data?.nodes ?? [];
    const products: SelectedResource[] = [];
    const collections: SelectedResource[] = [];

    for (const node of nodes) {
      if (!node?.id) continue;
      const image = node.featuredImage ?? node.image;
      const resource: SelectedResource = {
        id: node.id,
        title: node.title ?? node.id,
        ...(image?.url
          ? {
              imageUrl: image.url,
              ...(image.altText ? { imageAlt: image.altText } : {}),
            }
          : {}),
      };
      if (productSet.has(node.id)) products.push(resource);
      if (collectionSet.has(node.id)) collections.push(resource);
    }

    return {
      products: productIds.map(
        (id) => products.find((item) => item.id === id) ?? { id, title: id },
      ),
      collections: collectionIds.map(
        (id) => collections.find((item) => item.id === id) ?? { id, title: id },
      ),
    };
  } catch {
    return fallback;
  }
}

type PreviewProductNode = {
  title?: string;
  handle?: string;
  onlineStoreUrl?: string | null;
};

type PreviewResponse = {
  data?: {
    shop?: { primaryDomain?: { url?: string } };
    product?: PreviewProductNode | null;
    products?: { nodes?: PreviewProductNode[] };
  };
};

function previewProductFromNode(
  node: PreviewProductNode | null | undefined,
  shopUrl: string | undefined,
): PreviewProduct | null {
  if (!node?.title) return null;
  const url =
    node.onlineStoreUrl ||
    (shopUrl && node.handle
      ? `${shopUrl.replace(/\/$/, "")}/products/${node.handle}`
      : null);
  return { title: node.title, url };
}

export async function fetchPreviewProduct(
  admin: AdminApiContext,
  preferredProductId?: string | null,
): Promise<PreviewProduct | null> {
  const gid = toProductGid(preferredProductId);
  try {
    if (gid) {
      const response = await admin.graphql(
        `#graphql
          query FreshSlotPreviewProduct($id: ID!) {
            shop {
              primaryDomain {
                url
              }
            }
            product(id: $id) {
              title
              handle
              onlineStoreUrl
            }
          }`,
        { variables: { id: gid } },
      );
      const json = (await response.json()) as PreviewResponse;
      const found = previewProductFromNode(
        json.data?.product,
        json.data?.shop?.primaryDomain?.url,
      );
      if (found) return found;
    }

    const response = await admin.graphql(
      `#graphql
        query FreshSlotPreviewFirstProduct {
          shop {
            primaryDomain {
              url
            }
          }
          products(first: 1, sortKey: UPDATED_AT, reverse: true) {
            nodes {
              title
              handle
              onlineStoreUrl
            }
          }
        }`,
    );
    const json = (await response.json()) as PreviewResponse;
    return previewProductFromNode(
      json.data?.products?.nodes?.[0],
      json.data?.shop?.primaryDomain?.url,
    );
  } catch {
    return null;
  }
}
