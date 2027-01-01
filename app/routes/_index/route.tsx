import type {
  LoaderFunctionArgs,
  MetaFunction,
} from "react-router";
import { data, redirect, Form, useLoaderData } from "react-router";
import { login } from "../../shopify.server";
import {
  LOCALE_NAMES,
  SUPPORTED_LOCALES,
  directionFor,
  isRtl,
  normalizeLocale,
  resolveLocale,
  type Locale,
} from "../../i18n/config";
import { getMessages, type Messages } from "../../i18n/catalog.server";
import styles from "./styles.module.css";

const FEATURES: Array<{ title: keyof Messages; desc: keyof Messages }> = [
  { title: "f1Title", desc: "f1Desc" },
  { title: "f2Title", desc: "f2Desc" },
  { title: "f3Title", desc: "f3Desc" },
  { title: "f4Title", desc: "f4Desc" },
  { title: "f5Title", desc: "f5Desc" },
  { title: "f6Title", desc: "f6Desc" },
];

const STEPS: Array<{ title: keyof Messages; desc: keyof Messages }> = [
  { title: "s1Title", desc: "s1Desc" },
  { title: "s2Title", desc: "s2Desc" },
  { title: "s3Title", desc: "s3Desc" },
];

const FREE_FEATURES: Array<keyof Messages> = [
  "freeF1",
  "freeF2",
  "freeF3",
  "freeF4",
];

const PRO_FEATURES: Array<keyof Messages> = [
  "proF1",
  "proF2",
  "proF3",
  "proF4",
];

const FAQS: Array<{ q: keyof Messages; a: keyof Messages }> = [
  { q: "q1", a: "a1" },
  { q: "q2", a: "a2" },
  { q: "q3", a: "a3" },
];

const TRUST_ITEMS: Array<keyof Messages> = [
  "trustShopify",
  "trustLanguages",
  "trustFree",
  "trustSetup",
];

const PREVIEW_DAYS = 7;

function buildPreviewDays(locale: Locale) {
  const weekday = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  });
  const day = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    timeZone: "UTC",
  });
  const month = new Intl.DateTimeFormat(locale, {
    month: "short",
    timeZone: "UTC",
  });
  // Fixed dates keep the server HTML and the hydrated client identical.
  return Array.from({ length: PREVIEW_DAYS }, (_, index) => {
    const date = new Date(Date.UTC(2027, 0, 4 + index));
    const state =
      index === 1
        ? "selected"
        : index === 2
          ? "low"
          : index === 4
            ? "closed"
            : "open";
    return {
      weekday: weekday.format(date),
      day: day.format(date),
      month: month.format(date),
      state: state as "open" | "selected" | "low" | "closed",
      spots: index === 1 ? 6 : index === 2 ? 4 : 0,
    };
  });
}

function previewOrigin(request: Request): string {
  const configured = (process.env.SHOPIFY_APP_URL || "").trim();
  if (configured) return configured.replace(/\/$/, "");
  return new URL(request.url).origin;
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }
  const locale = resolveLocale(request);
  const messages = getMessages(locale);
  const origin = previewOrigin(request);
  const headers = new Headers();
  const requestedLocale = normalizeLocale(url.searchParams.get("locale"));
  if (requestedLocale) {
    headers.set(
      "Set-Cookie",
      `freshslot_locale=${encodeURIComponent(requestedLocale)}; Path=/; Max-Age=31536000; SameSite=Lax`,
    );
  }

  return data(
    {
      showForm: Boolean(login),
      locale,
      dir: directionFor(locale),
      messages,
      days: buildPreviewDays(locale),
      origin,
      languages: SUPPORTED_LOCALES.map((code) => ({
        code,
        name: LOCALE_NAMES[code],
        dir: directionFor(code),
        active: code === locale,
        href: `/?locale=${encodeURIComponent(code)}`,
      })),
    },
    { headers },
  );
};

export const meta: MetaFunction<typeof loader> = ({ data: loaderData, location }) => {
  const m = loaderData?.messages;
  if (!m) return [{ title: "FreshSlot — Delivery & pickup scheduling for Shopify" }];
  const origin = (loaderData?.origin || "").replace(/\/$/, "");
  const locale = loaderData?.locale || "en";
  const path = location.pathname === "/" ? "/" : location.pathname;
  const canonical = `${origin}${path}${locale === "en" ? "" : `?locale=${locale}`}`;
  return [
    { title: m.metaTitle },
    { name: "description", content: m.metaDescription },
    { name: "robots", content: "index,follow" },
    { property: "og:type", content: "website" },
    { property: "og:site_name", content: "FreshSlot" },
    { property: "og:title", content: m.metaTitle },
    { property: "og:description", content: m.metaDescription },
    { property: "og:url", content: canonical },
    { property: "og:locale", content: locale.replace("-", "_") },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: m.metaTitle },
    { name: "twitter:description", content: m.metaDescription },
    { tagName: "link", rel: "canonical", href: canonical },
    ...SUPPORTED_LOCALES.map((code) => ({
      tagName: "link" as const,
      rel: "alternate",
      hrefLang: code,
      href: `${origin}/?locale=${code}`,
    })),
    {
      tagName: "link" as const,
      rel: "alternate",
      hrefLang: "x-default",
      href: `${origin}/`,
    },
  ];
};

function splitHeroTitle(template: string, highlight: string) {
  const [before, ...rest] = template.split("{highlight}");
  return { before, after: rest.join("{highlight}"), hasHighlight: rest.length > 0, highlight };
}

function LogoMark() {
  return (
    <span className={styles.logoMark} aria-hidden="true">
      <svg viewBox="0 0 32 32" width="32" height="32" role="presentation">
        <rect width="32" height="32" rx="10" fill="currentColor" />
        <path
          d="M16.4 7.8c-4.9.4-8.1 3.4-8.4 8.2-.1 1.6.3 3.1 1 4.4 3.7-.6 6.3-2.2 7.9-4.8.2 3.2-1.2 6.2-4.2 8.4 4.9-.8 8.1-3.7 9-8.2.4-2.1.1-4.2-.8-6.1-1.4 1.2-2.5 2.8-3.1 4.7-.4-2.6-.1-4.8.5-6.6-.6 0-1.3 0-1.9 0Z"
          fill="#fff"
          opacity="0.94"
        />
      </svg>
    </span>
  );
}

function FeatureIcon({ index }: { index: number }) {
  const paths = [
    // clock / cutoff
    "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    // capacity / bars
    "M5 19V9m7 10V5m7 14v-7",
    // truck / delivery
    "M3 7h11v9H3V7Zm11 4h4l3 3v2h-7v-5ZM6.5 18.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm11 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
    // target
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0-3a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
    // calendar
    "M7 3v4m10-4v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
    // orders / export
    "M5 4h9l5 5v11H5V4Zm9 0v5h5M8 13h8M8 17h5",
  ];
  return (
    <span className={styles.featureIcon} aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        role="presentation"
      >
        <path d={paths[index % paths.length]} />
      </svg>
    </span>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m4.5 10.5 3.6 3.6 7.4-8" />
    </svg>
  );
}

export default function Index() {
  const { showForm, locale, dir, messages: m, days, languages } =
    useLoaderData<typeof loader>();
  const hero = splitHeroTitle(m.heroTitle, m.heroHighlight);
  const selectedDay = days.find((d) => d.state === "selected") ?? days[0];
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "FreshSlot",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Shopify",
    description: m.metaDescription,
    inLanguage: locale,
    offers: [
      { "@type": "Offer", name: m.freeName, price: "0", priceCurrency: "USD" },
      { "@type": "Offer", name: m.proName, price: "9.99", priceCurrency: "USD" },
    ],
  };

  return (
    <div className={styles.page} lang={locale} dir={dir} id="top">
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      <header className={styles.header}>
        <div className={`${styles.container} ${styles.headerInner}`}>
          <a className={styles.brand} href="/" aria-label="FreshSlot">
            <LogoMark />
            <span className={styles.brandName}>FreshSlot</span>
          </a>
          <nav className={styles.nav} aria-label="Primary">
            <a href="#features">{m.navFeatures}</a>
            <a href="#how">{m.navHow}</a>
            <a href="#pricing">{m.navPricing}</a>
            <a href="#faq">{m.navFaq}</a>
          </nav>
          <div className={styles.headerActions}>
            <details className={styles.localeMenu}>
              <summary className={styles.localeButton} aria-label="Language">
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18M12 3c2.4 2.6 3.6 5.6 3.6 9S14.4 18.4 12 21c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3Z" />
                </svg>
                <span className={styles.localeCurrent}>
                  {LOCALE_NAMES[locale]}
                </span>
              </summary>
              <div className={styles.localePanel} role="menu">
                {languages.map((language) => (
                  <a
                    key={language.code}
                    href={language.href}
                    lang={language.code}
                    dir={language.dir}
                    className={
                      language.active
                        ? `${styles.localeLink} ${styles.localeLinkActive}`
                        : styles.localeLink
                    }
                    role="menuitem"
                  >
                    {language.name}
                  </a>
                ))}
              </div>
            </details>
            <a className={styles.headerLogin} href="#login">
              {m.navLogin}
            </a>
          </div>
        </div>
      </header>

      <main id="main">
        <section className={styles.hero}>
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={`${styles.container} ${styles.heroGrid}`}>
            <div className={styles.heroCopy}>
              <span className={styles.badge}>
                <svg
                  viewBox="0 0 20 20"
                  width="14"
                  height="14"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M10 1.5 12.2 7l5.8.4-4.4 3.8 1.4 5.7L10 13.8 5 16.9l1.4-5.7L2 7.4 7.8 7 10 1.5Z" />
                </svg>
                {m.heroBadge}
              </span>
              <h1 className={styles.heroTitle}>
                {hero.hasHighlight ? (
                  <>
                    {hero.before}
                    <span className={styles.highlight}>{hero.highlight}</span>
                    {hero.after}
                  </>
                ) : (
                  m.heroTitle
                )}
              </h1>
              <p className={styles.lead}>{m.heroLead}</p>
              <div className={styles.heroCtas}>
                <a className={styles.primaryButton} href="#login">
                  {m.heroCtaPrimary}
                  <span aria-hidden="true">→</span>
                </a>
                <a className={styles.secondaryButton} href="#pricing">
                  {m.heroCtaSecondary}
                </a>
              </div>
              <p className={styles.heroNote}>
                <svg
                  viewBox="0 0 20 20"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m4.5 10.5 3.6 3.6 7.4-8" />
                </svg>
                {m.heroNote}
              </p>
            </div>

            <div className={styles.previewWrap}>
              <div className={styles.previewCard} aria-hidden="true">
                <div className={styles.previewTop}>
                  <span className={styles.previewDots}>
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className={styles.previewShop}>fresh &amp; local</span>
                </div>
                <h2 className={styles.previewHeading}>{m.previewTitle}</h2>
                <div className={styles.modeSwitch}>
                  <span className={styles.modeActive}>
                    <span className={styles.modeDot} />
                    {m.previewDelivery}
                  </span>
                  <span className={styles.modeIdle}>{m.previewPickup}</span>
                </div>
                <div className={styles.dayGrid}>
                  {days.map((day, index) => (
                    <div
                      key={index}
                      className={`${styles.dayCell} ${styles[`day_${day.state}`] ?? ""}`}
                    >
                      <span className={styles.dayWeekday}>{day.weekday}</span>
                      <span className={styles.dayNumber}>{day.day}</span>
                      <span className={styles.dayDot} />
                    </div>
                  ))}
                </div>
                <div className={styles.slotPanel}>
                  <div className={styles.slotTop}>
                    <span className={styles.slotDate}>
                      {selectedDay.weekday} {selectedDay.day} {selectedDay.month}
                    </span>
                    <span className={styles.spotsPill}>
                      {selectedDay.spots} {m.previewSpots}
                    </span>
                  </div>
                  <p className={styles.cutoffLine}>
                    <span className={styles.pulseDot} />
                    {m.previewCutoff}
                  </p>
                  <div className={styles.slotChips}>
                    <span className={styles.chipActive}>09:00 – 11:00</span>
                    <span className={styles.chip}>11:00 – 13:00</span>
                    <span className={styles.chipDisabled}>13:00 – 15:00</span>
                  </div>
                  <div className={styles.mockCart}>{m.previewAddToCart}</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.trustBar} aria-label="Highlights">
          <div className={`${styles.container} ${styles.trustGrid}`}>
            {TRUST_ITEMS.map((key) => (
              <div key={key} className={styles.trustItem}>
                <svg
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="m4.5 10.5 3.6 3.6 7.4-8" />
                </svg>
                <span>{m[key]}</span>
              </div>
            ))}
          </div>
        </section>

        <section id="features" className={styles.section}>
          <div className={styles.container}>
            <div className={styles.sectionHead}>
              <span className={styles.eyebrow}>FreshSlot</span>
              <h2 className={styles.sectionTitle}>{m.featuresTitle}</h2>
            </div>
            <div className={styles.featureGrid}>
              {FEATURES.map((feature, index) => (
                <article key={feature.title} className={styles.featureCard}>
                  <FeatureIcon index={index} />
                  <h3>{m[feature.title]}</h3>
                  <p>{m[feature.desc]}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className={styles.howSection}>
          <div className={styles.container}>
            <div className={styles.sectionHead}>
              <span className={styles.eyebrow}>3 steps</span>
              <h2 className={styles.sectionTitle}>{m.howTitle}</h2>
            </div>
            <ol className={styles.steps}>
              {STEPS.map((step, index) => (
                <li key={step.title} className={styles.step}>
                  <span className={styles.stepNumber}>{index + 1}</span>
                  <h3>{m[step.title]}</h3>
                  <p>{m[step.desc]}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="pricing" className={styles.section}>
          <div className={styles.container}>
            <div className={styles.sectionHead}>
              <span className={styles.eyebrow}>Pricing</span>
              <h2 className={styles.sectionTitle}>{m.pricingTitle}</h2>
            </div>
            <div className={styles.pricingGrid}>
              <article className={styles.planCard}>
                <div className={styles.planTop}>
                  <h3>{m.freeName}</h3>
                  <p className={styles.planDesc}>{m.freeDesc}</p>
                </div>
                <div className={styles.priceRow}>
                  <span className={styles.price}>$0</span>
                  <span className={styles.pricePeriod}>{m.freeBilling}</span>
                </div>
                <ul className={styles.planFeatures}>
                  {FREE_FEATURES.map((key) => (
                    <li key={key}>
                      <CheckIcon />
                      <span>{m[key]}</span>
                    </li>
                  ))}
                </ul>
                <a className={styles.planButton} href="#login">
                  {m.freeCta}
                </a>
              </article>

              <article className={`${styles.planCard} ${styles.planPro}`}>
                <span className={styles.planBadge}>{m.proBadge}</span>
                <div className={styles.planTop}>
                  <h3>{m.proName}</h3>
                  <p className={styles.planDesc}>{m.proDesc}</p>
                </div>
                <div className={styles.priceRow}>
                  <span className={styles.price}>$9.99</span>
                  <span className={styles.pricePeriod}>{m.proBilling}</span>
                </div>
                <ul className={styles.planFeatures}>
                  {PRO_FEATURES.map((key) => (
                    <li key={key}>
                      <CheckIcon />
                      <span>{m[key]}</span>
                    </li>
                  ))}
                </ul>
                <a
                  className={`${styles.planButton} ${styles.planButtonPro}`}
                  href="#login"
                >
                  {m.proCta}
                </a>
              </article>
            </div>
            <p className={styles.pricingFootnote}>{m.pricingFootnote}</p>
          </div>
        </section>

        <section id="faq" className={styles.section}>
          <div className={`${styles.container} ${styles.faqLayout}`}>
            <div className={styles.sectionHead}>
              <span className={styles.eyebrow}>FAQ</span>
              <h2 className={styles.sectionTitle}>{m.faqTitle}</h2>
            </div>
            <div className={styles.faqList}>
              {FAQS.map((item) => (
                <details key={item.q} className={styles.faqItem}>
                  <summary>
                    <span>{m[item.q]}</span>
                    <span className={styles.faqPlus} aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p>{m[item.a]}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.ctaSection}>
          <div className={`${styles.container} ${styles.ctaInner}`}>
            <div>
              <h2>{m.ctaTitle}</h2>
              <p>{m.ctaSubtitle}</p>
            </div>
            <a className={styles.ctaButton} href="#login">
              {m.ctaButton}
            </a>
          </div>
        </section>

        <section id="login" className={styles.loginSection}>
          <div className={`${styles.container} ${styles.loginGrid}`}>
            <div className={styles.loginIntro}>
              <span className={styles.eyebrow}>FreshSlot</span>
              <h2 className={styles.sectionTitle}>{m.loginTitle}</h2>
              <p className={styles.loginHint}>{m.loginHint}</p>
              <ul className={styles.loginPoints}>
                <li>
                  <CheckIcon />
                  <span>{m.trustShopify}</span>
                </li>
                <li>
                  <CheckIcon />
                  <span>{m.trustFree}</span>
                </li>
                <li>
                  <CheckIcon />
                  <span>{m.trustSetup}</span>
                </li>
              </ul>
            </div>
            {showForm ? (
              <div className={styles.loginCard}>
                <h3>{m.loginTitle}</h3>
                <Form
                  method="post"
                  action="/auth/login"
                  className={styles.form}
                >
                  <label className={styles.label}>
                    {m.loginShopLabel}
                    <input
                      className={styles.input}
                      type="text"
                      name="shop"
                      placeholder="your-store.myshopify.com"
                      autoComplete="url"
                      dir="ltr"
                      required
                    />
                  </label>
                  <button className={styles.submitButton} type="submit">
                    {m.loginButton}
                  </button>
                </Form>
              </div>
            ) : null}
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.container} ${styles.footerInner}`}>
          <div className={styles.footerBrand}>
            <LogoMark />
            <div>
              <strong>FreshSlot</strong>
              <p>{m.footerTagline}</p>
            </div>
          </div>
          <nav className={styles.footerLinks} aria-label="Footer">
            <a href="/privacy">{m.footerPrivacy}</a>
            <a href="/terms">{m.footerTerms}</a>
            <a href="/support">{m.footerSupport}</a>
            <a href="https://www.shopify.com" rel="noopener noreferrer">
              Shopify
            </a>
          </nav>
        </div>
        <div className={`${styles.container} ${styles.footerBottom}`}>
          <span>© 2027 FreshSlot</span>
          <a
            className={styles.langFooterLink}
            href={`/?locale=${encodeURIComponent(isRtl(locale) ? "en" : locale)}`}
            hrefLang="x-default"
          >
            {LOCALE_NAMES[locale]}
          </a>
        </div>
      </footer>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </div>
  );
}
