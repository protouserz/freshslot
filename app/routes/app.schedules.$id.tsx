import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import {
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { PLAN_SCHEDULE_LIMITS, isProPlan } from "../billing.plans";
import {
  createSchedule,
  deleteSchedule,
  ensureShopSettings,
  getSchedule,
  getShopSettings,
  listSchedules,
  parseScheduleForm,
  resolveBillingPlan,
  updateSchedule,
} from "../models/schedule.server";
import { computeAvailableSlots } from "../models/slots.server";
import { fetchResourceTitles } from "../models/shopify-resources.server";
import { sameTargeting } from "../utils/schedule-policy";
import { ScheduleForm } from "../components/schedule-form/ScheduleForm";
import { SchedulePreview } from "../components/schedule-form/SchedulePreview";
import styles from "../components/schedule-form/schedule-form.module.css";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session, admin, billing } = await authenticate.admin(request);
  const id = params.id;

  if (!id || !/^[\w-]+$/.test(id)) {
    throw new Response("Not found", { status: 404 });
  }

  await ensureShopSettings(session.shop);
  const schedule = await getSchedule(session.shop, id);
  if (!schedule) {
    throw new Response("Schedule not found", { status: 404 });
  }

  const [settings, billingCheck] = await Promise.all([
    getShopSettings(session.shop),
    billing.check(),
  ]);
  const activeNames = billingCheck.appSubscriptions
    .filter((s) => s.status === "ACTIVE")
    .map((s) => s.name);
  const plan = resolveBillingPlan(settings.billingPlan, activeNames);
  const isPro = isProPlan(plan);

  let products: Awaited<ReturnType<typeof fetchResourceTitles>>["products"] = [];
  let collections: Awaited<ReturnType<typeof fetchResourceTitles>>["collections"] =
    [];
  let overrideProducts = products;

  if (isPro) {
    const overrideIds = Object.keys(schedule.productOverrides);
    const productLookup = await fetchResourceTitles(
      admin,
      [...new Set([...schedule.productIds, ...overrideIds])],
      schedule.collectionIds,
    );
    products = productLookup.products.filter((product) =>
      schedule.productIds.includes(product.id),
    );
    collections = productLookup.collections;
    overrideProducts = productLookup.products.filter((product) =>
      overrideIds.includes(product.id),
    );
  }

  const preview = await computeAvailableSlots(session.shop, schedule);

  return {
    schedule,
    isPro,
    plan,
    products,
    collections,
    overrideProducts,
    preview,
  };
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { session, billing } = await authenticate.admin(request);
  const id = params.id;

  if (!id || !/^[\w-]+$/.test(id)) {
    throw new Response("Not found", { status: 404 });
  }

  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "delete") {
    await deleteSchedule(session.shop, id);
    return redirect("/app/schedules");
  }

  if (intent === "duplicate") {
    const existing = await getSchedule(session.shop, id);
    if (!existing) {
      throw new Response("Schedule not found", { status: 404 });
    }
    const [schedules, settings, billingCheck] = await Promise.all([
      listSchedules(session.shop),
      getShopSettings(session.shop),
      billing.check(),
    ]);
    const activeNames = billingCheck.appSubscriptions
      .filter((s) => s.status === "ACTIVE")
      .map((s) => s.name);
    const plan = resolveBillingPlan(settings.billingPlan, activeNames);
    const limit = PLAN_SCHEDULE_LIMITS[plan];
    if (Number.isFinite(limit) && schedules.length >= limit) {
      return {
        error: `Your ${plan} plan allows up to ${limit} schedule(s). Upgrade to Pro to duplicate schedules.`,
      };
    }
    const copy = await createSchedule(session.shop, {
      ...existing,
      title: `${existing.title} (copy)`.slice(0, 120),
      status: "draft",
      ...(isProPlan(plan)
        ? {}
        : { productIds: [], collectionIds: [], productOverrides: {} }),
    });
    return redirect(`/app/schedules/${copy.id}`);
  }

  try {
    const existing = await getSchedule(session.shop, id);
    if (!existing) {
      throw new Response("Schedule not found", { status: 404 });
    }

    const settings = await getShopSettings(session.shop);
    const billingCheck = await billing.check();
    const activeNames = billingCheck.appSubscriptions
      .filter((s) => s.status === "ACTIVE")
      .map((s) => s.name);
    const plan = resolveBillingPlan(settings.billingPlan, activeNames);

    const input = parseScheduleForm(formData);
    if (!isProPlan(plan) && !sameTargeting(input, existing)) {
      return {
        error:
          "Product targeting and per-product prep overrides are available on FreshSlot Pro.",
      };
    }

    await updateSchedule(session.shop, id, input);
    return redirect(`/app/schedules/${id}`);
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

export default function EditSchedule() {
  const { schedule, isPro, plan, products, collections, overrideProducts, preview } =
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
          <h1 className={styles.title}>{schedule.title}</h1>
          <p className={styles.subtitle}>
            Update cutoffs, capacity, fulfillment, and availability. Changes go
            live on your storefront immediately.
          </p>
        </header>

        <Form
          method="post"
          id="schedule-form"
          className={styles.grid}
          data-save-bar
        >
          <div className={styles.main}>
            <div className={styles.formCard}>
              <ScheduleForm
                mode="edit"
                defaultValues={schedule}
                products={products}
                collections={collections}
                overrideProducts={overrideProducts}
                isPro={isPro}
                planLabel={plan}
                error={actionData?.error}
                isSubmitting={isSubmitting}
              />
            </div>
          </div>

          <aside className={styles.previewAside}>
            <SchedulePreview
              title={schedule.title}
              fulfillmentType={schedule.fulfillmentType}
              locationLabel={schedule.locationLabel}
              timezone={schedule.timezone}
              cutoffTime={schedule.cutoffTime}
              slots={preview}
            />
          </aside>
        </Form>

        <div className={styles.dangerZone}>
          <div>
            <p className={styles.dangerZoneTitle}>Duplicate or delete</p>
            <p className={styles.dangerZoneText}>
              Duplicate this schedule as a new draft, or remove it. Existing
              scheduled orders stay in your order history, but the storefront
              picker stops offering a deleted schedule.
            </p>
          </div>
          <div className={styles.rowActions}>
            <Form method="post">
              <input type="hidden" name="intent" value="duplicate" />
              <s-button type="submit" variant="secondary">
                Duplicate schedule
              </s-button>
            </Form>
            <Form method="post">
              <input type="hidden" name="intent" value="delete" />
              <s-button type="submit" variant="tertiary" tone="critical">
                Delete schedule
              </s-button>
            </Form>
          </div>
        </div>
      </div>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
