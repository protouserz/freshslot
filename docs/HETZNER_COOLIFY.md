# Deploy FreshSlot on Hetzner with Coolify

This guide runs FreshSlot on a single Hetzner Cloud server managed by
[Coolify](https://coolify.io). Coolify builds the `Dockerfile`, runs database
migrations on boot (`prisma migrate deploy`), terminates HTTPS through its
built-in Traefik proxy, and mounts a named volume so SQLite data survives
redeploys.

## 1. Provision the Hetzner server

Recommended starting size for a small merchant base: **CX22** (2 vCPU, 4 GB
RAM, 40 GB SSD), Ubuntu 24.04 LTS, location closest to your merchants.

1. Create the server in the Hetzner Cloud Console and add your SSH key.
2. Point a DNS `A` record (and `AAAA` if using IPv6) for your app domain — for
   example `freshslot.yourdomain.com` — at the server's public IP.
3. Open the Hetzner firewall (and/or `ufw`) for **22/tcp**, **80/tcp**, and
   **443/tcp**. Coolify's dashboard is served over 443 after installation.

## 2. Install Coolify

SSH into the server and run the official installer:

```bash
ssh root@YOUR_HETZNER_IP
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

Open `http://YOUR_HETZNER_IP:8000`, create the first admin account, and set
Coolify's instance domain to `https://coolify.yourdomain.com` when prompted
(or in Settings → Instance). Complete onboarding.

## 3. Push FreshSlot to a Git repository

Coolify deploys from Git. From the FreshSlot repo:

```bash
git add .
git commit -m "FreshSlot competitor features + Coolify deploy config"
git remote add origin git@github.com:YOUR_ORG/freshslot.git
git push -u origin main
```

Coolify can access the repo via a GitHub App / deploy key or a public repo.

## 4. Create the application in Coolify

1. **+ New** → **Resource** → **Private Repository (with GitHub App)** or
   **Public Repository**, pick the repo and branch `main`.
2. Build Pack: choose **Docker Compose** and set the Compose file path to
   `docker-compose.coolify.yml` (or choose **Dockerfile** and Coolify will use
   `Dockerfile`; the Compose file is recommended because it declares the
   persistent volume and healthcheck).
3. Under **Environment Variables** add:

   | Key | Value | Notes |
   |-----|-------|-------|
   | `SHOPIFY_API_KEY` | from `shopify.app.freshslot.toml` / Partner dashboard | required |
   | `SHOPIFY_API_SECRET` | Partner dashboard client secret | required, secret |
   | `SHOPIFY_APP_URL` | `https://freshslot.yourdomain.com` | public HTTPS URL, no trailing slash |
   | `SCOPES` | `read_products,read_orders,write_app_proxy` | matches app config |
   | `DATABASE_URL` | `file:/data/production.sqlite` | already set in compose; keep it on `/data` |
   | `HOST` | `0.0.0.0` | already set in compose |
   | `PORT` | `3000` | Coolify routes the domain to container port 3000 |
   | `SHOPIFY_BILLING_TEST` | `false` | set `true` only on dev/test stores |
   | `SUPPORT_EMAIL` | `you@yourdomain.com` | optional, shown on `/support` |

4. **Persistent storage**: if deploying via the Compose file, the named volume
   `freshslot_data` is created automatically and mounted at `/data`. If
   deploying via Dockerfile instead, add a volume mount with destination
   `/data` and set `DATABASE_URL=file:/data/production.sqlite`.
5. **Domain**: add `https://freshslot.yourdomain.com` to the `freshslot`
   service, target port **3000**, and enable HTTPS (Let's Encrypt).
6. **Health check**: path `/health`, expected status 200. The Compose service
   also ships a container-level healthcheck.
7. Click **Deploy**. On first boot the entrypoint runs `prisma migrate deploy`
   against the persistent SQLite file, then starts the server.

## 5. Point Shopify at the Coolify deployment

Update the URLs in `shopify.app.toml` (or `shopify.app.freshslot.toml`, whichever
config your app uses):

```toml
application_url = "https://freshslot.yourdomain.com"

[auth]
redirect_urls = [
  "https://freshslot.yourdomain.com/auth/callback",
  "https://freshslot.yourdomain.com/auth/shopify/callback"
]

[app_proxy]
url = "https://freshslot.yourdomain.com/app-proxy"
subpath = "freshslot"
prefix = "apps"
```

Then deploy the app configuration and theme extension from your workstation:

```bash
npm run deploy
```

Install the app on a development store and verify:

- `https://freshslot.yourdomain.com/health` returns `{"ok":true,"service":"freshslot"}`
- Product page shows the FreshSlot widget and `/apps/freshslot/slots` returns days
- Admin dashboard shows health checks OK; a test order appears under Scheduled orders
- Redeploying the container in Coolify keeps schedules and scheduled orders (volume intact)

## 6. Backups and operations

SQLite lives at `/data/production.sqlite` inside the `freshslot_data` volume.
Coolify's **Scheduled Tasks** can run a nightly backup, for example:

```bash
sqlite3 /data/production.sqlite ".backup '/data/backup-$(date +%F).sqlite'"
```

Or copy the volume from the host:

```bash
docker run --rm -v freshslot_freshslot_data:/data -v "$PWD":/backup alpine \
  cp /data/production.sqlite /backup/freshslot-$(date +%F).sqlite
```

For multi-instance scale later, switch the Prisma datasource to PostgreSQL
(Coolify can provision a managed Postgres service) and run migrations the same
way.

## Troubleshooting

- **502 from Coolify**: confirm the container listens on `0.0.0.0:3000`
  (`HOST=0.0.0.0`, `PORT=3000`) and the domain's target port is 3000.
- **`SQLITE_CANTOPEN`**: `/data` is not writable or the volume is not mounted;
  verify the mounts tab and `DATABASE_URL=file:/data/production.sqlite`.
- **Webhook 401 / app proxy 404**: `SHOPIFY_APP_URL` must exactly match the
  HTTPS domain and the Shopify app config must be redeployed (`npm run deploy`).
- **OAuth redirect mismatch**: add both auth callback URLs to the Partner
  dashboard / TOML as shown above.
