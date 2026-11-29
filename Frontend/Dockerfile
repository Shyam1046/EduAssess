# syntax=docker/dockerfile:1

# ---- Build -----------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# The API URL is NOT baked in: it is injected at container start via config.js.
ENV VITE_API_BASE_URL=""
RUN npm run build

# ---- Runtime ---------------------------------------------------------------
FROM nginx:1.27-alpine
# Official image renders /etc/nginx/templates/*.template with envsubst on start.
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY docker/40-eduassess-runtime-config.sh /docker-entrypoint.d/40-eduassess-runtime-config.sh
RUN chmod +x /docker-entrypoint.d/40-eduassess-runtime-config.sh && rm -f /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

# Browser-facing API base URL (e.g. https://api-gateway-production.up.railway.app).
# Leave empty to use same-origin requests through the /api proxy below.
ENV PORT=80 \
    API_BASE_URL="" \
    # Optional: upstream for the same-origin /api proxy (e.g. http://api-gateway:8000).
    API_UPSTREAM="" \
    # DNS resolver for API_UPSTREAM (Docker's embedded DNS by default).
    NGINX_RESOLVER="127.0.0.11" \
    NGINX_ENVSUBST_FILTER="^(PORT|API_UPSTREAM|NGINX_RESOLVER)$"

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" || exit 1
