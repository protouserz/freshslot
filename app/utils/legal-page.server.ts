export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

type LegalPageInput = {
  title: string;
  description: string;
  active: "privacy" | "terms" | "support";
  bodyHtml: string;
};

export function renderLegalPage({
  title,
  description,
  active,
  bodyHtml,
}: LegalPageInput): Response {
  const nav = [
    { key: "home", href: "/", label: "Home" },
    { key: "privacy", href: "/privacy", label: "Privacy" },
    { key: "terms", href: "/terms", label: "Terms" },
    { key: "support", href: "/support", label: "Support" },
  ];
  const links = nav
    .map(
      (item) =>
        `<a href="${item.href}"${
          item.key === active ? ' aria-current="page"' : ""
        }>${item.label}</a>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} — FreshSlot</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <style>
    :root {
      --bg: #fbf8f2;
      --surface: #ffffff;
      --text: #182a21;
      --muted: #4f6158;
      --brand: #0f6b4f;
      --brand-strong: #0a4c38;
      --border: #e7dfd3;
      --soft: #e7f3ec;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0d1411;
        --surface: #14211b;
        --text: #eef4ef;
        --muted: #b3c4ba;
        --brand: #5cc79d;
        --brand-strong: #2f9b74;
        --border: #25362e;
        --soft: #173a2b;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background: var(--bg);
      color: var(--text);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.7;
      -webkit-font-smoothing: antialiased;
    }
    .wrap { max-width: 780px; margin: 0 auto; padding: 1.25rem 1.5rem 4rem; }
    header {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 0.75rem; padding-block: 0.85rem 1.5rem; border-bottom: 1px solid var(--border);
      margin-bottom: 2.25rem;
    }
    .brand {
      display: inline-flex; align-items: center; gap: 0.55rem; color: var(--text);
      text-decoration: none; font-weight: 800; font-size: 1.1rem; letter-spacing: -0.02em;
    }
    .mark {
      display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px;
      border-radius: 10px; background: var(--brand); color: #fff; font-size: 0.9rem;
    }
    nav { display: flex; flex-wrap: wrap; gap: 0.35rem 1.1rem; font-size: 0.88rem; }
    nav a { color: var(--muted); text-decoration: none; font-weight: 600; }
    nav a:hover, nav a[aria-current="page"] { color: var(--brand); }
    main {
      background: var(--surface); border: 1px solid var(--border); border-radius: 20px;
      padding: 2rem clamp(1.25rem, 4vw, 2.5rem); box-shadow: 0 18px 40px -28px rgba(24, 42, 33, 0.35);
    }
    h1 {
      margin: 0 0 0.4rem; font-family: "Iowan Old Style", Palatino, Georgia, serif;
      font-size: clamp(1.9rem, 4vw, 2.5rem); line-height: 1.15; letter-spacing: -0.03em; color: var(--brand);
    }
    h2 { margin: 1.75rem 0 0.45rem; font-size: 1.08rem; letter-spacing: -0.01em; }
    p, li { color: var(--muted); font-size: 0.95rem; }
    p { margin: 0 0 0.85rem; }
    ul { margin: 0 0 0.85rem; padding-inline-start: 1.25rem; }
    li { margin-bottom: 0.35rem; }
    a { color: var(--brand); }
    .updated { color: var(--muted); font-size: 0.82rem; margin-bottom: 1.5rem; }
    footer { margin-top: 1.75rem; color: var(--muted); font-size: 0.82rem; text-align: center; }
    footer a { color: var(--brand); text-decoration: none; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <a class="brand" href="/">
        <span class="mark" aria-hidden="true">❦</span>
        FreshSlot
      </a>
      <nav aria-label="Legal">${links}</nav>
    </header>
    <main>
      <h1>${escapeHtml(title)}</h1>
      ${bodyHtml}
    </main>
    <footer>
      © 2027 FreshSlot · <a href="/">freshslot.jitechnologysolutions.com</a>
    </footer>
  </div>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
