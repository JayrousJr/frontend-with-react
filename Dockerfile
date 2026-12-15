# Production image — Vite build served by nginx (~50MB final).
#
# Vite env vars are BUILD-time (baked into the JS bundle), so pass them as
# build args:
#
#   docker build \
#     --build-arg VITE_API_URL=https://api.example.com/api \
#     --build-arg VITE_GRAPHQL_URL=https://api.example.com/api/graphql \
#     -t hr-frontend .
#   docker run -p 8080:80 -e API_UPSTREAM=http://api:3005 hr-frontend
#
# For one address serving both, build with VITE_API_URL=/api and
# VITE_GRAPHQL_URL=/api/graphql: nginx forwards /api and /socket.io to the API.
#
# The app name shown in the UI comes from the backend's settings, not from
# the build.

FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

ARG VITE_API_URL=http://localhost:3005/api
ARG VITE_GRAPHQL_URL=http://localhost:3005/api/graphql
ARG VITE_AUTH_STRATEGY=jwt
ARG VITE_SENTRY_DSN=
ENV VITE_API_URL=$VITE_API_URL \
    VITE_GRAPHQL_URL=$VITE_GRAPHQL_URL \
    VITE_AUTH_STRATEGY=$VITE_AUTH_STRATEGY \
    VITE_SENTRY_DSN=$VITE_SENTRY_DSN

COPY . .
RUN pnpm build

FROM nginx:alpine AS runner
# nginx fills in ${API_UPSTREAM} when the container starts, so one image
# works wherever the API runs.
ENV API_UPSTREAM=http://api:3005 \
    HTTPS_PORT=443 \
    TLS_SAN=IP:127.0.0.1,DNS:localhost
# openssl makes the private certificate on first start (tls-certificate.sh).
RUN apk add --no-cache openssl
COPY --chmod=755 tls-certificate.sh /docker-entrypoint.d/05-tls-certificate.sh
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80 443
