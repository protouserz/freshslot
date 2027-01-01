/**
 * Localized copy for the FreshSlot public landing page (all 36 Shopify App
 * Store & merchant languages). Paid plan copy lives in `app/billing.plans.ts`.
 */
import en from "./locales/en.json";
import ar from "./locales/ar.json";
import bg from "./locales/bg.json";
import cs from "./locales/cs.json";
import da from "./locales/da.json";
import de from "./locales/de.json";
import el from "./locales/el.json";
import es from "./locales/es.json";
import fi from "./locales/fi.json";
import fr from "./locales/fr.json";
import he from "./locales/he.json";
import hi from "./locales/hi.json";
import hr from "./locales/hr.json";
import hu from "./locales/hu.json";
import id from "./locales/id.json";
import it from "./locales/it.json";
import ja from "./locales/ja.json";
import ko from "./locales/ko.json";
import lt from "./locales/lt.json";
import ms from "./locales/ms.json";
import nb from "./locales/nb.json";
import nl from "./locales/nl.json";
import pl from "./locales/pl.json";
import ptBR from "./locales/pt-BR.json";
import ptPT from "./locales/pt-PT.json";
import ro from "./locales/ro.json";
import ru from "./locales/ru.json";
import sk from "./locales/sk.json";
import sl from "./locales/sl.json";
import sv from "./locales/sv.json";
import th from "./locales/th.json";
import tr from "./locales/tr.json";
import ur from "./locales/ur.json";
import vi from "./locales/vi.json";
import zhCN from "./locales/zh-CN.json";
import zhTW from "./locales/zh-TW.json";
import type { Locale } from "./config";

export type Messages = typeof en;

export const MESSAGES: Record<Locale, Messages> = {
  en,
  ar,
  bg,
  cs,
  da,
  de,
  el,
  es,
  fi,
  fr,
  he,
  hi,
  hr,
  hu,
  id,
  it,
  ja,
  ko,
  lt,
  ms,
  nb,
  nl,
  pl,
  "pt-BR": ptBR,
  "pt-PT": ptPT,
  ro,
  ru,
  sk,
  sl,
  sv,
  th,
  tr,
  ur,
  vi,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
};

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale] ?? en;
}

export function hasHighlightPlaceholder(messages: Messages): boolean {
  return messages.heroTitle.includes("{highlight}");
}
