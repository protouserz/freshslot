/**
 * FreshSlot public-site localization configuration.
 *
 * The merchant admin is localized by Shopify (Polaris + App Bridge). The
 * public landing and legal pages support every Shopify App Store language,
 * including right-to-left scripts.
 */
export const SUPPORTED_LOCALES = [
  "en",
  "ar",
  "bg",
  "cs",
  "da",
  "de",
  "el",
  "es",
  "fi",
  "fr",
  "he",
  "hi",
  "hr",
  "hu",
  "id",
  "it",
  "ja",
  "ko",
  "lt",
  "ms",
  "nb",
  "nl",
  "pl",
  "pt-BR",
  "pt-PT",
  "ro",
  "ru",
  "sk",
  "sl",
  "sv",
  "th",
  "tr",
  "ur",
  "vi",
  "zh-CN",
  "zh-TW",
] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Languages written right-to-left. */
export const RTL_LOCALES: ReadonlySet<Locale> = new Set<Locale>(["ar", "he", "ur"]);

export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  ar: "العربية",
  bg: "Български",
  cs: "Čeština",
  da: "Dansk",
  de: "Deutsch",
  el: "Ελληνικά",
  es: "Español",
  fi: "Suomi",
  fr: "Français",
  he: "עברית",
  hi: "हिन्दी",
  hr: "Hrvatski",
  hu: "Magyar",
  id: "Bahasa Indonesia",
  it: "Italiano",
  ja: "日本語",
  ko: "한국어",
  lt: "Lietuvių",
  ms: "Bahasa Melayu",
  nb: "Norsk bokmål",
  nl: "Nederlands",
  pl: "Polski",
  "pt-BR": "Português (Brasil)",
  "pt-PT": "Português (Portugal)",
  ro: "Română",
  ru: "Русский",
  sk: "Slovenčina",
  sl: "Slovenščina",
  sv: "Svenska",
  th: "ไทย",
  tr: "Türkçe",
  ur: "اردو",
  vi: "Tiếng Việt",
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

export function isRtl(locale: Locale): boolean {
  return RTL_LOCALES.has(locale);
}

export function directionFor(locale: Locale): "rtl" | "ltr" {
  return isRtl(locale) ? "rtl" : "ltr";
}

export function normalizeLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  const cleaned = value.trim().replace(/_/g, "-");
  if (!cleaned) return null;
  const exact = SUPPORTED_LOCALES.find(
    (locale) => locale.toLowerCase() === cleaned.toLowerCase(),
  );
  if (exact) return exact;
  const lower = cleaned.toLowerCase();
  // "pt" without a region is most commonly Brazilian Portuguese in Shopify.
  if (lower === "pt") return "pt-BR";
  const base = lower.split("-")[0];
  const baseMatch = SUPPORTED_LOCALES.find(
    (locale) => locale.toLowerCase().split("-")[0] === base,
  );
  return baseMatch ?? null;
}

type LanguageEntry = { tag: string; quality: number; order: number };

export function parseAcceptLanguage(header: string | null): Locale | null {
  if (!header) return null;
  const entries: LanguageEntry[] = header
    .split(",")
    .map((part, order) => {
      const [rawTag, ...params] = part.trim().split(";");
      let quality = 1;
      for (const param of params) {
        const match = /^q=([0-9.]+)$/.exec(param.trim());
        if (match) quality = Number.parseFloat(match[1]);
      }
      return { tag: rawTag.trim(), quality: Number.isFinite(quality) ? quality : 0, order };
    })
    .filter((entry) => entry.tag && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.order - b.order);

  for (const entry of entries) {
    const locale = normalizeLocale(entry.tag);
    if (locale) return locale;
  }
  return null;
}

export function readLocaleCookie(cookieHeader: string | null): Locale | null {
  if (!cookieHeader) return null;
  const match = /(?:^|;\s*)freshslot_locale=([^;]+)/.exec(cookieHeader);
  if (!match) return null;
  try {
    return normalizeLocale(decodeURIComponent(match[1]));
  } catch {
    return normalizeLocale(match[1]);
  }
}

/**
 * Locale precedence for public pages:
 *   ?locale=xx  →  freshslot_locale cookie  →  Accept-Language  →  English.
 */
export function resolveLocale(request: Request): Locale {
  const url = new URL(request.url);
  const query = normalizeLocale(url.searchParams.get("locale"));
  if (query) return query;
  const fromCookie = readLocaleCookie(request.headers.get("cookie"));
  if (fromCookie) return fromCookie;
  return parseAcceptLanguage(request.headers.get("accept-language")) || DEFAULT_LOCALE;
}
