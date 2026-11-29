#!/bin/sh
set -eu

JVM_OPTS="-Xms64m -Xmx256m -XX:MaxMetaspaceSize=128m -XX:+UseSerialGC -Djava.security.egd=file:/dev/./urandom"
GATEWAY_PORT="${PORT:-8000}"

# Run Eureka on internal port 8761 and API Gateway on Railway's public $PORT.
PORT=8761 EUREKA_URL="http://127.0.0.1:8761/eureka/" java $JVM_OPTS -jar /app/eureka-server.jar &
EUREKA_PID=$!

# Wait until Eureka Server is accepting HTTP connections before starting API Gateway.
TRIES=0
while [ "$TRIES" -lt 30 ]; do
  if wget -qO- "http://127.0.0.1:8761/" >/dev/null 2>&1; then
    break
  fi
  TRIES=$((TRIES + 1))
  sleep 1
done

PORT="$GATEWAY_PORT" EUREKA_URL="http://127.0.0.1:8761/eureka/" EUREKA_PREFER_IP="${EUREKA_PREFER_IP:-false}" java $JVM_OPTS -jar /app/api-gateway.jar &
GATEWAY_PID=$!

trap 'kill "$EUREKA_PID" "$GATEWAY_PID" 2>/dev/null || true' TERM INT

while kill -0 "$EUREKA_PID" 2>/dev/null && kill -0 "$GATEWAY_PID" 2>/dev/null; do
  sleep 2
done

echo "One of the processes exited; stopping container." >&2
kill "$EUREKA_PID" "$GATEWAY_PID" 2>/dev/null || true
exit 1
