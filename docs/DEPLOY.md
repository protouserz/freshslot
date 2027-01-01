# FreshSlot deployment & release runbook

FreshSlot runs as a single Node container (React Router v7 + `@shopify/shopify-app-react-router`)
with SQLite on a persistent volume. It is deployed on Hetzner with Coolify.

## Live endpoints

| Purpose | URL |
|---|---|
| Primary domain | https://freshslot.jitechnologysolutions.com |
| Fallback (sslip) domain | https://freshslot.168.119.108.161.sslip.io |
| Health check | `/health` — returns `{ ok, service, commit, localeCount }` |
| Sitemap | `/sitemap.xml` — includes hreflang alternates for all 36 locales |
| Robots | `/robots.txt` |
| Legal | `/privacy`, `/terms`, `/support` |

## Container & environment

- `Dockerfile`: multi-stage build, `npm run build`, production start via
  `npm run start` / `@react-router/serve`, binds `0.0.0.0:$PORT` with `EXPOSE 3000`.
- Persistent volume mounted at `/data`; `DATABASE_URL="file:/data/production.sqlite"`.
- Required environment: `SHOPIFY_API_KEY`, `SHOPIFY_API_SECRET`, `SHOPIFY_APP_URL`,
  `SCOPES`, `PORT`, `NODE_ENV=production`, `DATABASE_URL`. See `.env.example`.
- `SOURCE_COMMIT` is injected at deploy time (Coolify build arg / env) so
  `/health` reports the live commit.
- `docker-compose.coolify.yml` defines the service, volume, and health check for
  Coolify's Docker Compose deployment.

## Release steps

1. Run preflight locally: `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`.
2. Build: `npm run build` (verifies the production bundle compiles).
3. Commit and push to `main` on GitHub (`protouserz/freshslot`).
4. Coolify (`app uuid 1bqtvc9jnsktcrcj0acayzeg`) redeploys automatically or via
   webhook; the health check polls `/health`.
5. Verify with `app-factory verify freshslot`: checks primary and fallback
   domains, `/health` ok + commit + `localeCount == 36`, sitemap/robots/legal
   routes, and locale probes (`?locale=fr`, `?locale=ar` RTL).
6. Create/publish the GitHub release and record the report with
   `app-factory ship freshslot`.

## Rollback

Redeploy the previous image from Coolify's deployments list, or revert the
commit on `main`. The SQLite volume at `/data` is independent of the image, so
rolling back code does not lose orders or schedules.

## Troubleshooting

- **502 / unhealthy**: check container logs for Prisma migration failures or a
  missing `/data` volume; confirm `DATABASE_URL` points at the persisted file.
- **DNS**: primary domain CNAME/A record is managed via Vercel DNS; the
  sslip.io fallback always resolves to the Hetzner host.
- **Webhooks**: confirm `shopify.app.toml` URLs point at the primary domain and
  the `/webhooks/compliance` route is reachable.
