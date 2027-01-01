# FreshSlot design system & visual QA

## Design direction

The public landing page leads with a warm, food-fresh aesthetic: a deep green
primary (`#0f6b4f`, also the browser theme color), soft cream surfaces, and an
amber accent for highlights. The goal is to feel calm and trustworthy for a
bakery owner while still reading as a polished, modern SaaS product. The admin
uses Shopify Polaris 2 so it feels native to the Shopify admin.

## Color palette & tokens

- **Primary**: `#0f6b4f` — brand green for CTAs, links, and the icon mark.
- **Primary soft**: `#e6f3ee` — badge backgrounds and subtle highlights.
- **Accent**: `#f4a340` — limited-use highlights such as "most popular" badges.
- **Neutrals / surface**: white cards on `#f7f8f6` page background; dark mode uses `#0e1512` page and `#16211d` elevated cards.
- **Text**: `#14201b` primary, `#4f5d56` secondary; both meet WCAG AA contrast (4.5:1+) on their backgrounds.
- **Tokens**: CSS custom properties in `app/routes/_index/styles.module.css` (`--fs-bg`, `--fs-surface`, `--fs-text`, `--fs-muted`, `--fs-border`, `--fs-primary`, `--fs-radius`, `--fs-shadow`), overridden under `prefers-color-scheme: dark`.

## Typography & type scale

- **Font stack**: system UI stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`) for fast first paint and zero font-loading cost.
- **Type scale**: hero 2.75rem/1.1, section titles 2rem/1.2, card titles 1.125rem/1.35, body 1rem/1.6, small 0.875rem/1.5 — fluid via `clamp()` so headlines scale down cleanly on mobile.
- **Weights**: 700 for headings, 500–600 for buttons and badges, 400 for body; line length capped near 65ch for readability.

## Layout & responsive criteria

- **Mobile-first**: single-column layout at 375px viewport, 2-column feature grid at 640px, 3-column at 960px, centered max-width container of 1120px on desktop.
- **Hero**: two-column desktop layout (copy + interactive delivery-slot widget mockup) that stacks on mobile.
- **Navigation**: sticky header with backdrop blur, collapsible links on small viewports, and a language switcher with all 36 locales.
- **RTL support**: `dir="rtl"` on `<html>` for Arabic, Hebrew, and Urdu; layout uses logical properties where practical.
- **Touch targets**: buttons and accordion triggers are at least 44px tall.

## Accessibility & contrast

- Semantic landmarks (`header`, `main`, `footer`), skip-friendly headings, and visible `:focus-visible` outlines in the primary color.
- All text/background pairs target WCAG 2.1 AA contrast (4.5:1 for body, 3:1 for large text); the primary green on white is ~5.8:1 and white on primary is ~6.1:1.
- Decorative mockup elements marked `aria-hidden`; accordion uses native `<details>`/`<summary>`; animations respect `prefers-reduced-motion`.
- Language switcher labels are native language names; `lang` and `dir` attributes update per locale.

## Visual QA

Screenshots in `docs/screenshots/` capture desktop light mode, mobile light
mode, and the dark-mode landing page after each design pass. QA checklist:
header alignment, hero spacing, card hover states, pricing table legibility,
FAQ toggle behavior, footer links, dark-mode contrast, and 375px mobile
overflow.
