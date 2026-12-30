# @shopify/cli requires Node >=22.12 (see package.json engines)
FROM node:22-alpine
RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ENV NODE_ENV=production
# Bind all interfaces so Coolify/Traefik, Render, Fly, and Docker can reach the app.
ENV HOST=0.0.0.0
ENV PORT=3000
# Default path for platforms without a mounted volume. Override with
# DATABASE_URL=file:/data/production.sqlite on Hetzner + Coolify (see
# docs/HETZNER_COOLIFY.md) so SQLite lives on a persistent volume.
ENV DATABASE_URL=file:./prisma/production.sqlite

RUN npx prisma generate && npm run build && npm prune --omit=dev
RUN npx prisma generate && mkdir -p /data

EXPOSE 3000

CMD ["npm", "run", "docker-start"]
