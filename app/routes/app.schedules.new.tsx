import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { PLAN_SCHEDULE_LIMITS, isProPlan } from "../billing.plans";
import {
  createSchedule,
  ensureShopSettings,
  getShopSettings,
  listSchedules,
  parseScheduleForm,
  resolveBillingPlan,
  scheduleUsesProFeatures,
} from "../models/schedule.server";
import { planAvailableDays } from "../models/slots.server";
import { buildPreviewSchedule } from "../constants/preview";
import { ScheduleForm } from "../components/schedule-form/ScheduleForm";
import { SchedulePreview } from "../components/schedule-form/SchedulePreview";
import styles from "../components/schedule-form/schedule-form.module.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, billing } = await authenticate.admin(request);
  await ensureShopSettings(session.shop);

  const [schedules, settings] = await Promise.all([
    listSchedules(session.shop),
    getShopSettings(session.shop),
  ]);

  const billingCheck = await billing.check();
  const activeNames = billingCheck.appSubscriptions
    .filter((s) => s.status === "ACTIVE")
    .map((s) => s.name);
  const plan = resolveBillingPlan(settings.billingPlan, activeNames);
  const limit = PLAN_SCHEDULE_LIMITS[plan];
  const scheduleCount = schedules.length;
  const limitReached = Number.isFinite(limit) && scheduleCount >= limit;

  const previewSchedule = buildPreviewSchedule("bakery", {
    title: "Local delivery",
    status: "active",
  });

  return {
    plan,
    isPro: isProPlan(plan),
    scheduleCount,
    limit: Number.isFinite(limit) ? limit : null,
    limitReached,
    initialPreview: planAvailableDays(previewSchedule, { now: new Date() }),
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, billing } = await authenticate.admin(request);
  const formData = await request.formData();

  try {
    const [schedules, settings] = await Promise.all([
      listSchedules(session.shop),
      getShopSettings(session.shop),
    ]);

    const billingCheck = await billing.check();
    const activeNames = billingCheck.appSubscriptions
      .filter((s) => s.status === "ACTIVE")
      .map((s) => s.name);
    const plan = resolveBillingPlan(settings.billingPlan, activeNames);
    const limit = PLAN_SCHEDULE_LIMITS[plan];

    if (Number.isFinite(limit) && schedules.length >= limit) {
      return {
        error: `Your ${plan} plan allows up to ${limit} schedule(s). Upgrade to add more.`,
      };
    }

    const input = parseScheduleForm(formData);
    if (!isProPlan(plan) && scheduleUsesProFeatures(input)) {
      return {
        error:
          "Product targeting and per-product prep overrides are available on FreshSlot Pro.",
      };
    }

    const schedule = await createSchedule(session.shop, input);
    return redirect(`/app/schedules/${schedule.id}`);
  } catch (error) {
    if (error instanceof Response) {
      return { error: await error.text() };
    }
    if (error instanceof Error) {
      return { error: error.message };
    }
    throw error;
  }
};

export default function NewSchedule() {
  const { plan, isPro, limit, limitReached, initialPreview } =
    useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <s-page>
      <div className={styles.page}>
        <header className={styles.header}>
          <Link to="/app/schedules" className={styles.backLink}>
            ← Back to schedules
          </Link>
          <h1 className={styles.title}>Create delivery schedule</h1>
          <p className={styles.subtitle}>
            Choose an industry template, then fine-tune cutoffs, capacity,
            fulfillment, and availability. The preview updates after you save.
          </p>
        </header>

        {limitReached ? (
          <div className={styles.warningBanner}>
            Your {plan} plan allows up to {limit} schedule
            {limit === 1 ? "" : "s"} and you already have {limit}.{" "}
            <Link to="/app/billing">Upgrade to Pro</Link> for unlimited
            schedules.
          </div>
        ) : null}

        <Form
          method="post"
          id="schedule-form"
          className={styles.grid}
          data-save-bar
        >
          <div className={styles.main}>
            <div className={styles.formCard}>
              <ScheduleForm
                mode="create"
                defaultValues={{
                  title: "Local delivery",
                  status: "active",
                  templateType: "bakery",
                }}
                isPro={isPro}
                planLabel={plan}
                error={actionData?.error}
                isSubmitting={isSubmitting}
              />
            </div>
          </div>
          <aside className={styles.previewAside}>
            <SchedulePreview
              title="Local delivery"
              fulfillmentType={initialPreview.fulfillmentType}
              locationLabel={initialPreview.locationLabel}
              timezone={initialPreview.timezone}
              cutoffTime={initialPreview.cutoffTime}
              slots={initialPreview}
            />
          </aside>
        </Form>
      </div>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
