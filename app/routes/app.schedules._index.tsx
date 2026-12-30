import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Link, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { listSchedules } from "../models/schedule.server";
import styles from "../components/dashboard/dashboard.module.css";
import { shortFulfillmentLabel } from "../utils/fulfillment";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const schedules = await listSchedules(session.shop);
  return { schedules };
};

export default function SchedulesIndex() {
  const { schedules } = useLoaderData<typeof loader>();

  return (
    <s-page>
      <s-button slot="primary-action" href="/app/schedules/new">
        Create schedule
      </s-button>

      <div className={styles.dashboard}>
        <header className={styles.header}>
          <div>
            <h1 className={styles.headerTitle}>Delivery schedules</h1>
            <p className={styles.headerSubtitle}>
              Manage cutoff times, fulfillment modes, capacity, and date overrides
            </p>
          </div>
        </header>

        <div className={styles.panel}>
          {schedules.length === 0 ? (
            <s-stack direction="block" gap="base">
              <s-text tone="neutral">
                No schedules yet. Start with a bakery, florist, or meal prep
                template.
              </s-text>
              <s-button href="/app/schedules/new">Create schedule</s-button>
            </s-stack>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Fulfillment</th>
                    <th>Template</th>
                    <th>Status</th>
                    <th>Timezone</th>
                    <th>Cutoff</th>
                    <th>Capacity</th>
                    <th>Prep</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((schedule) => (
                    <tr key={schedule.id}>
                      <td>
                        <Link
                          className={styles.tableLink}
                          to={`/app/schedules/${schedule.id}`}
                        >
                          {schedule.title}
                        </Link>
                      </td>
                      <td>
                        {shortFulfillmentLabel(schedule.fulfillmentType)}
                      </td>
                      <td>{schedule.templateType}</td>
                      <td>
                        <s-badge
                          tone={
                            schedule.status === "active" ? "success" : "warning"
                          }
                        >
                          {schedule.status}
                        </s-badge>
                      </td>
                      <td>{schedule.timezone.split("/").pop()}</td>
                      <td>{schedule.cutoffTime}</td>
                      <td>{schedule.dailyCapacity}/day</td>
                      <td>{schedule.prepHours}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
