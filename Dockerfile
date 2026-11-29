# 1. compila la shell React   2. Caddy la serve e fa da proxy (Caddyfile)
FROM node:20-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM caddy:2.8-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=web /web/dist /srv
COPY entrypoint.sh /entrypoint.sh
CMD ["/entrypoint.sh"]
