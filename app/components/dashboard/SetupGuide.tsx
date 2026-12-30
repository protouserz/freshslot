import { useFetcher } from "react-router";
import { AdminDeepLinkButton, ExternalLinkButton } from "../AdminLink";
import { SButton } from "../polaris";
import type { PreviewProduct } from "../../utils/resources";
import styles from "./dashboard.module.css";

type SetupGuideProps = {
  hasSchedules: boolean;
  hasActiveSchedule: boolean;
  themeEditorUrl: string;
  storefrontProduct?: PreviewProduct | null;
};

export function SetupGuide({
  hasSchedules,
  hasActiveSchedule,
  themeEditorUrl,
  storefrontProduct,
}: SetupGuideProps) {
  const fetcher = useFetcher();

  const steps = [
    {
      id: "schedule",
      done: hasSchedules,
      title: hasSchedules ? "Delivery schedule created" : "Create a delivery schedule",
      body: hasSchedules
        ? "Fine-tune cutoffs, capacity, blackout dates, and fulfillment options."
        : "Pick a bakery, florist, or meal prep template, then set your cutoff and daily capacity.",
      action: hasSchedules ? (
        <SButton href="/app/schedules" variant="secondary">
          Manage schedules
        </SButton>
      ) : (
        <SButton href="/app/schedules/new" variant="primary">
          Create schedule
        </SButton>
      ),
    },
    {
      id: "active",
      done: hasActiveSchedule,
      title: hasActiveSchedule ? "Schedule is active" : "Activate your schedule",
      body: hasActiveSchedule
        ? "Customers can now only book dates and slots your schedule allows."
        : "Set the schedule status to Active so the storefront widget can load it.",
      action: hasActiveSchedule ? null : (
        <SButton href="/app/schedules" variant="secondary">
          Open schedules
        </SButton>
      ),
    },
    {
      id: "theme",
      done: false,
      title: "Add the delivery picker to your theme",
      body: "In the theme editor, open a product or cart template and add the FreshSlot delivery picker app block.",
      action: (
        <AdminDeepLinkButton href={themeEditorUrl} variant="secondary">
          Open theme editor
        </AdminDeepLinkButton>
      ),
    },
    {
      id: "preview",
      done: false,
      title: "Preview & test on your storefront",
      body: storefrontProduct?.title
        ? `Open ${storefrontProduct.title}, choose a date, and add it to cart — the picker writes delivery details automatically.`
        : "Open a product page, choose a date and time, and add it to cart to confirm the delivery details attach to the order.",
      action: storefrontProduct?.url ? (
        <ExternalLinkButton href={storefrontProduct.url}>
          Preview live product
        </ExternalLinkButton>
      ) : (
        <AdminDeepLinkButton href={themeEditorUrl} variant="secondary">
          Preview in theme editor
        </AdminDeepLinkButton>
      ),
    },
  ];

  return (
    <div className={styles.setupGuide}>
      <div className={styles.setupGuideHeader}>
        <div>
          <h2 className={styles.panelTitle}>Set up FreshSlot</h2>
          <p className={styles.setupGuideSubtitle}>
            Four quick steps to start taking capacity-aware delivery and
            pickup orders.
          </p>
        </div>
        <fetcher.Form method="post" action="/app">
          <input type="hidden" name="intent" value="dismiss-setup" />
          <SButton
            type="submit"
            variant="tertiary"
            {...(fetcher.state !== "idle" ? { loading: true } : {})}
          >
            Dismiss
          </SButton>
        </fetcher.Form>
      </div>

      <ol className={styles.setupSteps}>
        {steps.map((step, index) => (
          <li
            key={step.id}
            className={step.done ? styles.setupStepDone : styles.setupStep}
          >
            <span className={styles.setupStepIndex} aria-hidden="true">
              {step.done ? "✓" : index + 1}
            </span>
            <div className={styles.setupStepBody}>
              <p className={styles.setupStepTitle}>{step.title}</p>
              <p className={styles.setupStepText}>{step.body}</p>
              {step.action}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
