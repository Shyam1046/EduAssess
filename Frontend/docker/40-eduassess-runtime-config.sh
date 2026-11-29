#!/bin/sh
# Writes runtime configuration before Nginx starts:
#   - /usr/share/nginx/html/config.js  (API base URL for the SPA)
#   - /etc/nginx/eduassess/security-headers.conf (CSP allowing that API origin)
set -eu

HTML=/usr/share/nginx/html
CONF_DIR=/etc/nginx/eduassess
mkdir -p "$CONF_DIR"

API_BASE_URL="${API_BASE_URL:-}"
# Strip trailing slashes; reject quotes to keep the generated JS well-formed.
API_BASE_URL=$(printf '%s' "$API_BASE_URL" | sed 's:/*$::')
case "$API_BASE_URL" in *\"*|*\\*) echo "API_BASE_URL contains invalid characters" >&2; exit 1;; esac

cat > "$HTML/config.js" <<JS
window.__EDUASSESS_CONFIG__ = { apiBaseUrl: "${API_BASE_URL}" };
JS

# Origin (scheme://host[:port]) of the API for connect-src.
API_ORIGIN=$(printf '%s' "$API_BASE_URL" | sed -E 's#^(https?://[^/]+).*#\1#')
case "$API_ORIGIN" in http://*|https://*) ;; *) API_ORIGIN="";; esac

cat > "$CONF_DIR/security-headers.conf" <<NGINX
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' ${API_ORIGIN}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;
NGINX

echo "eduassess: API_BASE_URL='${API_BASE_URL:-<same-origin>}' API_UPSTREAM='${API_UPSTREAM:-<disabled>}'"
