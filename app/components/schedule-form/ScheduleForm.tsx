import { useMemo, useRef, useState, type ChangeEvent } from "react";
import type {
  DeliveryScheduleInput,
  FulfillmentType,
  SelectedResource,
  TemplateType,
} from "../../types/schedule";
import { TEMPLATE_DEFAULTS } from "../../constants/schedule.defaults";
import { formatDateOverridesText } from "../../utils/schedule-text";
import { supportedTimezones } from "../../utils/time";
import { holidaysForYear } from "../../utils/holidays";
import { ProductPickerField } from "../ProductPickerField";
import { ProductOverridesEditor } from "../ProductOverridesEditor";
import styles from "./schedule-form.module.css";

const DAY_OPTIONS = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

const TEMPLATES: {
  id: TemplateType;
  icon: string;
  name: string;
  description: string;
}[] = [
  {
    id: "bakery",
    icon: "🥐",
    name: "Bakery",
    description: "Same-day cutoff 11am, 24h prep, Mon–Sat delivery",
  },
  {
    id: "florist",
    icon: "💐",
    name: "Florist",
    description: "Same-day cutoff 2pm, 12h prep, 7 days",
  },
  {
    id: "meal_prep",
    icon: "🥗",
    name: "Meal prep",
    description: "No same-day, 48h prep, weekday pickup",
  },
  {
    id: "custom",
    icon: "⚙️",
    name: "Custom",
    description: "Start from a balanced default and configure everything",
  },
];

function setFormField(form: HTMLFormElement, name: string, value: string) {
  const element = form.elements.namedItem(name);
  if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement
  ) {
    element.value = value;
  }
}

function applyTemplateDefaults(form: HTMLFormElement, template: TemplateType) {
  const defaults = TEMPLATE_DEFAULTS[template];
  setFormField(form, "cutoffTime", defaults.cutoffTime);
  setFormField(form, "prepHours", String(defaults.prepHours));
  setFormField(form, "dailyCapacity", String(defaults.dailyCapacity));
  setFormField(form, "slotCapacity", String(defaults.slotCapacity));
  setFormField(form, "slotDurationMin", String(defaults.slotDurationMin));
  setFormField(form, "slotStartHour", String(defaults.slotStartHour));
  setFormField(form, "slotEndHour", String(defaults.slotEndHour));
  setFormField(
    form,
    "bookingHorizonDays",
    String(defaults.bookingHorizonDays),
  );
  setFormField(form, "fulfillmentType", defaults.fulfillmentType);
  const locationElement = form.elements.namedItem("locationLabel");
  if (
    locationElement instanceof HTMLInputElement &&
    defaults.locationLabel &&
    !locationElement.value.trim()
  ) {
    locationElement.value = defaults.locationLabel;
  }

  form
    .querySelectorAll<HTMLInputElement>('input[name="operatingDays"]')
    .forEach((checkbox) => {
      checkbox.checked = defaults.operatingDays.includes(Number(checkbox.value));
    });
  const sameDay = form.querySelector<HTMLInputElement>(
    'input[name="sameDayEnabled"]',
  );
  if (sameDay) sameDay.checked = defaults.sameDayEnabled;

  form
    .querySelectorAll<HTMLInputElement>('input[name^="cutoffTime_"]')
    .forEach((input) => {
      input.value = "";
    });
}

export type ScheduleFormProps = {
  mode: "create" | "edit";
  defaultValues?: Partial<DeliveryScheduleInput>;
  products?: SelectedResource[];
  collections?: SelectedResource[];
  overrideProducts?: SelectedResource[];
  isPro?: boolean;
  planLabel?: string;
  error?: string;
  isSubmitting?: boolean;
};

export function ScheduleForm({
  mode,
  defaultValues = {},
  products = [],
  collections = [],
  overrideProducts = [],
  isPro = false,
  planLabel = "Free",
  error,
  isSubmitting,
}: ScheduleFormProps) {
  const initialTemplate = defaultValues.templateType ?? "bakery";
  const defaults = TEMPLATE_DEFAULTS[initialTemplate];
  const [selectedTemplate, setSelectedTemplate] =
    useState<TemplateType>(initialTemplate);
  const [appliedHint, setAppliedHint] = useState<string | null>(null);
  const blackoutRef = useRef<HTMLTextAreaElement>(null);
  const [holidayYear] = useState(() => new Date().getFullYear());
  const appendHolidays = (year: number) => {
    const textarea = blackoutRef.current;
    if (!textarea) return;
    const existing = textarea.value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const merged = new Set(existing);
    for (const holiday of holidaysForYear(year)) merged.add(holiday.date);
    textarea.value = [...merged].sort().join("\n");
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const timezones = useMemo(() => {
    const zones = supportedTimezones();
    const current = defaultValues.timezone ?? defaults.timezone;
    return zones.includes(current) ? zones : [current, ...zones];
  }, [defaultValues.timezone, defaults.timezone]);

  const operatingDays = defaultValues.operatingDays ?? defaults.operatingDays;
  const cutoffTimes = defaultValues.cutoffTimes ?? defaults.cutoffTimes ?? {};
  const dateOverridesText = formatDateOverridesText(
    defaultValues.dateOverrides ?? {},
  );
  const hasExistingProFeatures =
    (defaultValues.productIds?.length ?? 0) > 0 ||
    (defaultValues.collectionIds?.length ?? 0) > 0 ||
    Object.keys(defaultValues.productOverrides ?? {}).length > 0;

  const handleTemplateChange = (
    event: ChangeEvent<HTMLInputElement>,
    template: TemplateType,
  ) => {
    setSelectedTemplate(template);
    const form = event.currentTarget.form;
    if (form) applyTemplateDefaults(form, template);
    setAppliedHint(
      `${TEMPLATES.find((item) => item.id === template)?.name ?? template} defaults applied.`,
    );
  };

  return (
    <>
      {error ? (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      ) : null}

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Industry template</h2>
        <p className={styles.sectionHint}>
          Pick a starting point — selecting a template fills the fields below
          with sensible defaults, and you can fine-tune every setting.
        </p>
        <div className={styles.templateGrid}>
          {TEMPLATES.map((template) => (
            <label
              key={template.id}
              className={
                selectedTemplate === template.id
                  ? styles.templateCardSelected
                  : styles.templateCard
              }
            >
              <input
                type="radio"
                name="templateType"
                value={template.id}
                checked={selectedTemplate === template.id}
                onChange={(event) =>
                  handleTemplateChange(event, template.id)
                }
                style={{ position: "absolute", opacity: 0 }}
              />
              <div className={styles.templateIcon}>{template.icon}</div>
              <p className={styles.templateName}>{template.name}</p>
              <p className={styles.templateDesc}>{template.description}</p>
            </label>
          ))}
        </div>
        {appliedHint ? (
          <p className={styles.appliedHint}>{appliedHint}</p>
        ) : null}
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Basics</h2>
        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="title">
              Schedule name
            </label>
            <input
              id="title"
              name="title"
              className={styles.input}
              required
              maxLength={120}
              defaultValue={defaultValues.title ?? "Local delivery"}
              placeholder="Saturday delivery"
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="status">
              Status
            </label>
            <select
              id="status"
              name="status"
              className={styles.select}
              defaultValue={defaultValues.status ?? "active"}
            >
              <option value="active">Active</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="timezone">
              Timezone
            </label>
            <input
              id="timezone"
              name="timezone"
              className={styles.input}
              list="freshslot-timezones"
              required
              maxLength={64}
              defaultValue={defaultValues.timezone ?? defaults.timezone}
              autoComplete="off"
            />
            <datalist id="freshslot-timezones">
              {timezones.map((zone) => (
                <option key={zone} value={zone} />
              ))}
            </datalist>
            <span className={styles.fieldHint}>
              Cutoffs, lead times, and slot labels use this store-local
              timezone.
            </span>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Fulfillment</h2>
        <p className={styles.sectionHint}>
          Tell customers whether this schedule is for local delivery or store
          pickup, and where to find you.
        </p>
        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="fulfillmentType">
              Fulfillment type
            </label>
            <select
              id="fulfillmentType"
              name="fulfillmentType"
              className={styles.select}
              defaultValue={
                (defaultValues.fulfillmentType ??
                  defaults.fulfillmentType) as FulfillmentType
              }
            >
              <option value="delivery">Local delivery</option>
              <option value="pickup">Store pickup</option>
              <option value="shipping">Shipping</option>
            </select>
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="locationLabel">
              Location or delivery area (optional)
            </label>
            <input
              id="locationLabel"
              name="locationLabel"
              className={styles.input}
              maxLength={120}
              defaultValue={
                defaultValues.locationLabel ?? defaults.locationLabel ?? ""
              }
              placeholder="e.g. 12 Oak Ave or Delivery within 10 miles"
            />
            <span className={styles.fieldHint}>
              Shown to customers in the storefront picker.
            </span>
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Delivery area check (postal codes)</h2>
        <p className={styles.sectionHint}>
          Ask customers for a postal code before showing dates, and allow or
          block deliveries by postcode or prefix. Add patterns like{" "}
          <code>90210</code> or <code>M5V*</code> (one per line).
        </p>
        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="postalCodeMode">
              Postal code rule
            </label>
            <select
              id="postalCodeMode"
              name="postalCodeMode"
              className={styles.select}
              defaultValue={
                defaultValues.postalCodeMode ?? defaults.postalCodeMode ?? "off"
              }
            >
              <option value="off">Off — show slots to everyone</option>
              <option value="allow">Allow only listed postal codes</option>
              <option value="block">Block listed postal codes</option>
            </select>
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="postalCodeMessage">
              Customer message (optional)
            </label>
            <input
              id="postalCodeMessage"
              name="postalCodeMessage"
              className={styles.input}
              maxLength={160}
              defaultValue={defaultValues.postalCodeMessage ?? ""}
              placeholder="Enter your postal code to check delivery."
            />
          </div>
        </div>
        <div className={styles.field} style={{ marginTop: "1rem" }}>
          <label className={styles.label} htmlFor="postalCodesRaw">
            Postal code patterns
          </label>
          <textarea
            id="postalCodesRaw"
            name="postalCodesRaw"
            className={styles.textarea}
            placeholder={"902*\nM5V\nSW1A*"}
            defaultValue={(defaultValues.postalCodes ?? []).join("\n")}
          />
          <span className={styles.fieldHint}>
            Exact codes match only that code; end with * to match a prefix.
          </span>
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Cutoff &amp; capacity</h2>
        <p className={styles.sectionHint}>
          Block same-day orders after your cutoff, enforce prep lead time, and
          cap daily and per-slot volume.
        </p>
        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="cutoffTime">
              Default same-day cutoff
            </label>
            <input
              id="cutoffTime"
              name="cutoffTime"
              type="time"
              className={styles.input}
              defaultValue={defaultValues.cutoffTime ?? defaults.cutoffTime}
              required
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="prepHours">
              Prep lead time (hours)
            </label>
            <input
              id="prepHours"
              name="prepHours"
              type="number"
              min={1}
              max={720}
              className={styles.input}
              defaultValue={defaultValues.prepHours ?? defaults.prepHours}
              required
            />
            <span className={styles.fieldHint}>
              Slots starting sooner than this are hidden.
            </span>
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="dailyCapacity">
              Daily order cap
            </label>
            <input
              id="dailyCapacity"
              name="dailyCapacity"
              type="number"
              min={1}
              max={10000}
              className={styles.input}
              defaultValue={
                defaultValues.dailyCapacity ?? defaults.dailyCapacity
              }
              required
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="slotCapacity">
              Per-slot cap (0 = no cap)
            </label>
            <input
              id="slotCapacity"
              name="slotCapacity"
              type="number"
              min={0}
              max={10000}
              className={styles.input}
              defaultValue={defaultValues.slotCapacity ?? 0}
            />
            <span className={styles.fieldHint}>
              Limits orders for each time slot, independent of the daily cap.
            </span>
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="bookingHorizonDays">
              Booking horizon (days)
            </label>
            <input
              id="bookingHorizonDays"
              name="bookingHorizonDays"
              type="number"
              min={1}
              max={60}
              className={styles.input}
              defaultValue={
                defaultValues.bookingHorizonDays ?? defaults.bookingHorizonDays
              }
              required
            />
            <span className={styles.fieldHint}>
              How far ahead customers can pick a date (1–60 days).
            </span>
          </div>
        </div>
        <div className={styles.checkboxRow} style={{ marginTop: "1rem" }}>
          <label className={styles.checkboxLabel}>
            <input
              type="checkbox"
              name="sameDayEnabled"
              value="true"
              defaultChecked={
                defaultValues.sameDayEnabled ?? defaults.sameDayEnabled
              }
            />
            Allow same-day orders before the cutoff
          </label>
        </div>
      </div>

      <details className={styles.details}>
        <summary className={styles.detailsSummary}>
          Per-weekday cutoff times (optional)
        </summary>
        <p className={styles.sectionHint} style={{ marginTop: "0.75rem" }}>
          Override the default cutoff for specific weekdays. Leave a day blank
          to use the default cutoff above.
        </p>
        <div className={styles.fieldGrid}>
          {DAY_OPTIONS.map((day) => (
            <div key={day.value} className={styles.field}>
              <label className={styles.label} htmlFor={`cutoffTime_${day.value}`}>
                {day.label}
              </label>
              <input
                id={`cutoffTime_${day.value}`}
                name={`cutoffTime_${day.value}`}
                type="time"
                className={styles.input}
                defaultValue={cutoffTimes[String(day.value)] ?? ""}
              />
            </div>
          ))}
        </div>
      </details>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Operating days</h2>
        <div className={styles.checkboxRow}>
          {DAY_OPTIONS.map((day) => (
            <label key={day.value} className={styles.checkboxLabel}>
              <input
                type="checkbox"
                name="operatingDays"
                value={String(day.value)}
                defaultChecked={operatingDays.includes(day.value)}
              />
              {day.label}
            </label>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Time slots</h2>
        <p className={styles.sectionHint}>
          Slots are generated from the first start hour through the last end
          hour using the slot length.
        </p>
        <div className={styles.fieldGrid}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="slotStartHour">
              First slot starts (hour)
            </label>
            <input
              id="slotStartHour"
              name="slotStartHour"
              type="number"
              min={0}
              max={23}
              className={styles.input}
              defaultValue={
                defaultValues.slotStartHour ?? defaults.slotStartHour
              }
              required
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="slotEndHour">
              Last slot ends (hour)
            </label>
            <input
              id="slotEndHour"
              name="slotEndHour"
              type="number"
              min={1}
              max={24}
              className={styles.input}
              defaultValue={defaultValues.slotEndHour ?? defaults.slotEndHour}
              required
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="slotDurationMin">
              Slot length (minutes)
            </label>
            <input
              id="slotDurationMin"
              name="slotDurationMin"
              type="number"
              min={15}
              max={480}
              step={15}
              className={styles.input}
              defaultValue={
                defaultValues.slotDurationMin ?? defaults.slotDurationMin
              }
              required
            />
          </div>
        </div>
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Blackout dates</h2>
        <p className={styles.sectionHint}>
          One date per line (YYYY-MM-DD) for holidays or closed days. Date
          overrides below take precedence.
        </p>
        <div className={styles.presetRow}>
          <span className={styles.presetLabel}>Quick add US holidays:</span>
          {[holidayYear, holidayYear + 1].map((year) => (
            <button
              key={year}
              type="button"
              className={styles.presetChip}
              onClick={() => appendHolidays(year)}
            >
              + {year} holidays
            </button>
          ))}
        </div>
        <textarea
          ref={blackoutRef}
          name="blackoutDatesRaw"
          className={styles.textarea}
          placeholder={"2026-12-25\n2027-01-01"}
          defaultValue={(defaultValues.blackoutDates ?? []).join("\n")}
        />
      </div>

      <div className={styles.section}>
        <h2 className={styles.sectionTitle}>Date overrides</h2>
        <p className={styles.sectionHint}>
          One date per line. Add{" "}
          <code>capacity=30</code>, <code>cutoff=12:00</code>, or{" "}
          <code>note=Holiday hours</code> — or <code>closed</code> to close a
          day. An override can also open a normally closed weekday or override a
          blackout date.
        </p>
        <textarea
          name="dateOverridesText"
          className={styles.textarea}
          placeholder={
            "2026-12-24 capacity=30 cutoff=12:00 note=Christmas Eve hours\n2026-12-26 closed"
          }
          defaultValue={dateOverridesText}
        />
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeaderRow}>
          <h2 className={styles.sectionTitle}>
            Product targeting &amp; prep overrides
          </h2>
          <span className={isPro ? styles.proBadge : styles.freeBadge}>
            {isPro ? "Pro" : `${planLabel} plan`}
          </span>
        </div>

        {isPro ? (
          <>
            <p className={styles.sectionHint}>
              Leave product and collection targeting empty to apply this
              schedule to every product. Product targeting takes priority over
              collections, which take priority over an all-products schedule.
            </p>
            <div className={styles.field}>
              <span className={styles.label}>Target products (optional)</span>
              <ProductPickerField
                name="productIds"
                initialProducts={products}
                resourceType="product"
                browseLabel="Browse products"
              />
            </div>
            <div className={styles.field} style={{ marginTop: "1rem" }}>
              <span className={styles.label}>Target collections (optional)</span>
              <ProductPickerField
                name="collectionIds"
                initialProducts={collections}
                resourceType="collection"
                browseLabel="Browse collections"
              />
            </div>
            <div className={styles.field} style={{ marginTop: "1.25rem" }}>
              <span className={styles.label}>
                Per-product prep time overrides (optional)
              </span>
              <p className={styles.sectionHint} style={{ marginBottom: "0.5rem" }}>
                Give specific products their own prep lead time, cutoff time,
                available weekdays, or hide the picker entirely.
              </p>
              <ProductOverridesEditor
                name="productOverrides"
                initialProducts={overrideProducts}
                initialOverrides={defaultValues.productOverrides ?? {}}
                defaultPrepHours={defaultValues.prepHours ?? defaults.prepHours}
              />
            </div>
          </>
        ) : (
          <>
            <p className={styles.lockedNote}>
              Product targeting, collection targeting, and per-product prep
              overrides are available on FreshSlot Pro.{" "}
              <a href="/app/billing" className={styles.inlineLink}>
                Upgrade to Pro
              </a>
            </p>
            {hasExistingProFeatures ? (
              <p className={styles.fieldHint}>
                Existing Pro settings are preserved while you edit other
                schedule settings. Upgrade to change them.
              </p>
            ) : null}
            <input
              type="hidden"
              name="productIds"
              value={JSON.stringify(defaultValues.productIds ?? [])}
              readOnly
            />
            <input
              type="hidden"
              name="collectionIds"
              value={JSON.stringify(defaultValues.collectionIds ?? [])}
              readOnly
            />
            <input
              type="hidden"
              name="productOverrides"
              value={JSON.stringify(defaultValues.productOverrides ?? {})}
              readOnly
            />
          </>
        )}
      </div>

      <div className={styles.actions}>
        <s-button
          type="submit"
          variant="primary"
          {...(isSubmitting ? { loading: true } : {})}
        >
          {mode === "create" ? "Create schedule" : "Save changes"}
        </s-button>
        <s-button href="/app/schedules" variant="tertiary">
          Cancel
        </s-button>
      </div>
    </>
  );
}
