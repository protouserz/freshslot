import { useCallback, useMemo, useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import { SButton } from "./polaris";
import { normalizePickerItem } from "../utils/resources";
import type {
  ProductOverride,
  ProductOverrides,
  SelectedResource,
} from "../types/schedule";
import styles from "./schedule-form/schedule-form.module.css";

const DAY_OPTIONS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

type OverrideRow = SelectedResource & {
  prepHours: number;
  cutoffTime: string;
  availableDays: number[];
  disabled: boolean;
};

type ProductOverridesEditorProps = {
  name?: string;
  initialProducts: SelectedResource[];
  initialOverrides: ProductOverrides;
  defaultPrepHours: number;
};

export function ProductOverridesEditor({
  name = "productOverrides",
  initialProducts,
  initialOverrides,
  defaultPrepHours,
}: ProductOverridesEditorProps) {
  const shopify = useAppBridge();
  const [rows, setRows] = useState<OverrideRow[]>(() =>
    Object.entries(initialOverrides).map(([id, override]) => {
      const product = initialProducts.find((item) => item.id === id);
      return {
        id,
        title: product?.title ?? id,
        ...(product?.imageUrl
          ? {
              imageUrl: product.imageUrl,
              ...(product.imageAlt ? { imageAlt: product.imageAlt } : {}),
            }
          : {}),
        prepHours: override.prepHours ?? defaultPrepHours,
        cutoffTime: override.cutoffTime ?? "",
        availableDays: override.availableDays ?? [],
        disabled: override.disabled === true,
      };
    }),
  );

  const serialized = useMemo(() => {
    const value: ProductOverrides = {};
    for (const row of rows) {
      const override: ProductOverride = {
        prepHours: row.prepHours,
      };
      if (/^([01]\d|2[0-3]):[0-5]\d$/.test(row.cutoffTime)) {
        override.cutoffTime = row.cutoffTime;
      }
      if (row.availableDays.length > 0) {
        override.availableDays = [...row.availableDays].sort((a, b) => a - b);
      }
      if (row.disabled) override.disabled = true;
      value[row.id] = override;
    }
    return JSON.stringify(value);
  }, [rows]);

  const openPicker = useCallback(async () => {
    const selected = await shopify.resourcePicker({
      type: "product",
      multiple: true,
      selectionIds: rows.map((row) => ({ id: row.id })),
    });
    if (!selected) return;

    const normalized = selected.map((item) =>
      normalizePickerItem(item as never),
    );
    setRows((current) =>
      normalized.map((item) => {
        const existing = current.find((row) => row.id === item.id);
        return {
          ...item,
          prepHours: existing?.prepHours ?? defaultPrepHours,
          cutoffTime: existing?.cutoffTime ?? "",
          availableDays: existing?.availableDays ?? [],
          disabled: existing?.disabled ?? false,
        };
      }),
    );
  }, [shopify, rows, defaultPrepHours]);

  const updatePrepHours = (id: string, value: string) => {
    const parsed = Number(value);
    setRows((current) =>
      current.map((row) =>
        row.id === id
          ? {
              ...row,
              prepHours: Number.isFinite(parsed)
                ? Math.min(720, Math.max(1, Math.trunc(parsed)))
                : row.prepHours,
            }
          : row,
      ),
    );
  };

  const updateRow = (id: string, patch: Partial<OverrideRow>) => {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  };

  const toggleDay = (id: string, day: number) => {
    setRows((current) =>
      current.map((row) => {
        if (row.id !== id) return row;
        const has = row.availableDays.includes(day);
        return {
          ...row,
          availableDays: has
            ? row.availableDays.filter((value) => value !== day)
            : [...row.availableDays, day].sort((a, b) => a - b),
        };
      }),
    );
  };

  const removeRow = (id: string) => {
    setRows((current) => current.filter((row) => row.id !== id));
  };

  return (
    <div>
      <input type="hidden" name={name} value={serialized} readOnly />

      <div className={styles.productToolbar}>
        <input
          className={styles.searchInput}
          type="text"
          placeholder="Search products"
          readOnly
          onFocus={openPicker}
          aria-label="Search products for per-product rules"
        />
        <SButton type="button" variant="secondary" onClick={openPicker}>
          Choose products
        </SButton>
      </div>

      {rows.length === 0 ? (
        <p className={styles.emptyProducts}>
          No product rules yet. Pick products that need their own prep lead
          time, cutoff time, available days, or should hide the picker.
        </p>
      ) : (
        <ul className={styles.overrideList}>
          {rows.map((row) => (
            <li key={row.id} className={styles.overrideRow}>
              <div className={styles.overrideMain}>
                <div className={styles.productThumb} aria-hidden="true">
                  {row.imageUrl ? (
                    <img
                      className={styles.productThumbImage}
                      src={row.imageUrl}
                      alt={row.imageAlt || ""}
                      width={40}
                      height={40}
                      loading="lazy"
                    />
                  ) : null}
                </div>
                <div className={styles.productMeta}>
                  <p className={styles.productName}>{row.title}</p>
                </div>
                <label className={styles.overrideHours}>
                  <span>Prep hours</span>
                  <input
                    type="number"
                    min={1}
                    max={720}
                    className={styles.input}
                    value={row.prepHours}
                    onChange={(event) =>
                      updatePrepHours(row.id, event.target.value)
                    }
                    aria-label={`Prep hours for ${row.title}`}
                  />
                </label>
                <label className={styles.overrideHours}>
                  <span>Cutoff</span>
                  <input
                    type="time"
                    className={styles.input}
                    value={row.cutoffTime}
                    onChange={(event) =>
                      updateRow(row.id, { cutoffTime: event.target.value })
                    }
                    aria-label={`Cutoff time for ${row.title}`}
                  />
                </label>
                <button
                  type="button"
                  className={styles.removeButton}
                  onClick={() => removeRow(row.id)}
                  aria-label={`Remove override for ${row.title}`}
                >
                  ×
                </button>
              </div>

              <div className={styles.overrideExtras}>
                <fieldset className={styles.dayFieldset}>
                  <legend className={styles.overrideLegend}>
                    Available days for this product (none checked = all
                    schedule days)
                  </legend>
                  <div className={styles.overrideDays}>
                    {DAY_OPTIONS.map((day) => (
                      <label key={day.value} className={styles.dayChip}>
                        <input
                          type="checkbox"
                          checked={row.availableDays.includes(day.value)}
                          onChange={() => toggleDay(row.id, day.value)}
                        />
                        {day.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={row.disabled}
                    onChange={(event) =>
                      updateRow(row.id, { disabled: event.target.checked })
                    }
                  />
                  Hide the delivery picker for this product
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
