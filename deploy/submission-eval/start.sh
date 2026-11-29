#!/bin/sh
set -eu

JVM_OPTS="-Xms64m -Xmx280m -XX:MaxMetaspaceSize=128m -XX:+UseSerialGC -Djava.security.egd=file:/dev/./urandom"
export EUREKA_PREFER_IP="${EUREKA_PREFER_IP:-false}"

PORT=8004 EUREKA_INSTANCE_PORT=8004 java $JVM_OPTS -jar /app/evaluation-service.jar &
EVAL_PID=$!

PORT=8003 EUREKA_INSTANCE_PORT=8003 java $JVM_OPTS -jar /app/submission-service.jar &
SUB_PID=$!

trap 'kill "$EVAL_PID" "$SUB_PID" 2>/dev/null || true' TERM INT

while kill -0 "$EVAL_PID" 2>/dev/null && kill -0 "$SUB_PID" 2>/dev/null; do
  sleep 2
done

echo "One of the processes exited; stopping container." >&2
kill "$EVAL_PID" "$SUB_PID" 2>/dev/null || true
exit 1
