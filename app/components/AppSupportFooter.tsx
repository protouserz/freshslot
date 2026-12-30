import { ExternalLinkButton } from "./AdminLink";
import { SButton } from "./polaris";
import styles from "./support-footer.module.css";

export function AppSupportFooter({ privacyUrl }: { privacyUrl: string }) {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <s-text tone="neutral">
          Need a hand with schedules, capacity, or the theme widget?
        </s-text>
        <div className={styles.actions}>
          <SButton variant="secondary" href="/app/support">
            Support
          </SButton>
          <ExternalLinkButton href={privacyUrl}>
            Privacy policy
          </ExternalLinkButton>
        </div>
      </div>
    </footer>
  );
}
