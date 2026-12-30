import { useCallback, useEffect, useRef, useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import { SButton } from "./polaris";
import { normalizePickerItem } from "../utils/resources";
import type { SelectedResource } from "../types/schedule";
import styles from "./schedule-form/schedule-form.module.css";

type ProductPickerFieldProps = {
  name?: string;
  initialProducts?: SelectedResource[];
  required?: boolean;
  browseLabel?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  resourceType?: "product" | "collection";
  onSelectionChange?: (products: SelectedResource[]) => void;
};

export function ProductPickerField({
  name = "productIds",
  initialProducts = [],
  required = false,
  browseLabel,
  searchPlaceholder,
  emptyLabel,
  resourceType = "product",
  onSelectionChange,
}: ProductPickerFieldProps) {
  const shopify = useAppBridge();
  const [products, setProducts] = useState<SelectedResource[]>(initialProducts);
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const onSelectionChangeRef = useRef(onSelectionChange);

  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  }, [onSelectionChange]);

  useEffect(() => {
    onSelectionChangeRef.current?.(products);
  }, [products]);

  const hiddenValue = products.map((product) => product.id).join("\n");

  useEffect(() => {
    const input = hiddenInputRef.current;
    if (!input) return;
    if (input.value !== hiddenValue) {
      input.value = hiddenValue;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, [hiddenValue]);

  const openPicker = useCallback(async () => {
    const selected = await shopify.resourcePicker({
      type: resourceType,
      multiple: true,
      selectionIds: products.map((product) => ({ id: product.id })),
    });

    if (!selected) return;

    setProducts(selected.map((item) => normalizePickerItem(item as never)));
  }, [shopify, products, resourceType]);

  const removeProduct = (id: string) => {
    setProducts((current) => current.filter((product) => product.id !== id));
  };

  return (
    <div>
      <input
        ref={hiddenInputRef}
        type="hidden"
        name={name}
        defaultValue={hiddenValue}
        required={required && products.length === 0}
      />

      <div className={styles.productToolbar}>
        <input
          className={styles.searchInput}
          type="text"
          placeholder={
            searchPlaceholder ??
            (resourceType === "collection"
              ? "Search collections"
              : "Search products")
          }
          readOnly
          onFocus={openPicker}
          aria-label={
            searchPlaceholder ??
            (resourceType === "collection"
              ? "Search collections"
              : "Search products")
          }
        />
        <SButton type="button" variant="secondary" onClick={openPicker}>
          {browseLabel ??
            (resourceType === "collection"
              ? "Browse collections"
              : "Browse products")}
        </SButton>
      </div>

      {products.length === 0 ? (
        <p className={styles.emptyProducts}>
          {emptyLabel ??
            (resourceType === "collection"
              ? "No collections selected yet."
              : "No products selected yet.")}
        </p>
      ) : (
        <ul className={styles.productList}>
          {products.map((product) => (
            <li key={product.id} className={styles.productRow}>
              <div className={styles.productThumb} aria-hidden="true">
                {product.imageUrl ? (
                  <img
                    className={styles.productThumbImage}
                    src={product.imageUrl}
                    alt={product.imageAlt || ""}
                    width={40}
                    height={40}
                    loading="lazy"
                  />
                ) : null}
              </div>
              <div className={styles.productMeta}>
                <p className={styles.productName}>{product.title}</p>
                <p className={styles.productSubtext}>Included</p>
              </div>
              <button
                type="button"
                className={styles.removeButton}
                onClick={() => removeProduct(product.id)}
                aria-label={`Remove ${product.title}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
