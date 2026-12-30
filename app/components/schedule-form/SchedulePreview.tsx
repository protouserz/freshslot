import type { SlotsResponse } from "../../models/slots.server";
import styles from "./schedule-form.module.css";

type SchedulePreviewProps = {
  title: string;
  fulfillmentType: "delivery" | "pickup" | "shipping";
  locationLabel: string;
  timezone: string;
  cutoffTime: string;
  slots: SlotsResponse | null;
};

export function SchedulePreview({
  title,
  fulfillmentType,
  locationLabel,
  timezone,
  cutoffTime,
  slots,
}: SchedulePreviewProps) {
  const isPickup = fulfillmentType === "pickup";
  const isShipping = fulfillmentType === "shipping";
  const verb = isPickup ? "pick up" : isShipping ? "ship" : "deliver";
  const modeLabel = isPickup
    ? "Store pickup"
    : isShipping
      ? "Shipping"
      : "Local delivery";
  const modeWord = isPickup ? "pickup" : isShipping ? "shipping" : "delivery";
  const days = slots?.days.slice(0, 6) ?? [];
  const firstDay = days[0];
  const visibleSlots =
    firstDay?.slots.filter((slot) => slot.available).slice(0, 6) ?? [];

  return (
    <div className={styles.previewAsideInner}>
      <div className={styles.previewCaption}>
        <span className={styles.previewCaptionDot} aria-hidden="true" />
        Live storefront preview
      </div>
      <div className={styles.previewWidget}>
        <div className={styles.previewHeader}>
          <span className={styles.previewIcon} aria-hidden="true">
            {isPickup ? "🏬" : isShipping ? "📦" : "🚚"}
          </span>
          <div>
            <p className={styles.previewBrand}>FreshSlot</p>
            <p className={styles.previewTitle}>When should we {verb}?</p>
          </div>
        </div>
        <div className={styles.previewBody}>
          <div className={styles.previewMetaRow}>
            <span className={styles.previewBadge}>{modeLabel}</span>
            {locationLabel ? (
              <span className={styles.previewLocation}>{locationLabel}</span>
            ) : null}
          </div>

          {days.length === 0 ? (
            <p className={styles.previewEmpty}>
              No {modeWord} slots available right now.
              Adjust your schedule or check back later.
            </p>
          ) : (
            <>
              <p className={styles.previewLabel}>Date</p>
              <div className={styles.previewDates}>
                {days.map((day, index) => (
                  <span
                    key={day.date}
                    className={
                      index === 0
                        ? styles.previewDateSelected
                        : styles.previewDate
                    }
                  >
                    {day.label}
                  </span>
                ))}
              </div>

              {visibleSlots.length > 0 ? (
                <>
                  <p className={styles.previewLabel}>Time</p>
                  <div className={styles.previewSlots}>
                    {visibleSlots.map((slot, index) => (
                      <span
                        key={slot.value}
                        className={
                          index === 0
                            ? styles.previewSlotSelected
                            : styles.previewSlot
                        }
                      >
                        {slot.label}
                      </span>
                    ))}
                  </div>
                </>
              ) : null}

              {firstDay ? (
                <p className={styles.previewCapacity}>
                  {firstDay.remainingCapacity} {modeWord}{" "}
                  {firstDay.remainingCapacity === 1 ? "spot" : "spots"} left
                  {firstDay.note ? ` · ${firstDay.note}` : ""}
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>
      <p className={styles.previewFootNote}>
        {title} · {timezone.replace(/_/g, " ")} · cutoff {cutoffTime}. Heading,
        colors, calendar layout, and display options are set in the theme
        editor block settings.
      </p>
    </div>
  );
}
