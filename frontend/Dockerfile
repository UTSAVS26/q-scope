# syntax=docker/dockerfile:1
#
# Build from the repository root (the web build needs the API contract in docs/api/src):
#   docker build -f frontend/Dockerfile --target runtime .
#
# dev     the development server used by infrastructure/compose.yaml
# build   compiles the web app to static files
# runtime Caddy serving those files, forwarding /api to the backend (see frontend/Caddyfile)

FROM node:26-slim AS dev
WORKDIR /srv/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
RUN chown -R node:node /srv/frontend
USER node
EXPOSE 5173
CMD ["npm", "run", "dev"]

FROM node:26-slim AS build
WORKDIR /srv/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
# The API types are generated from the contract (never committed), one folder above the app.
COPY docs/api/src /srv/docs/api/src
COPY frontend ./
RUN npm run build

FROM caddy:2-alpine AS runtime
COPY --from=build /srv/frontend/dist /srv/www
COPY frontend/Caddyfile /etc/caddy/Caddyfile
EXPOSE 80 443 443/udp
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
  CMD wget -q --spider http://127.0.0.1:80/ || exit 1
