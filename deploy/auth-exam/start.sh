#!/bin/sh
set -eu

JVM_OPTS="-Xms64m -Xmx280m -XX:MaxMetaspaceSize=128m -XX:+UseSerialGC -Djava.security.egd=file:/dev/./urandom"
export EUREKA_PREFER_IP="${EUREKA_PREFER_IP:-false}"

PORT=8001 EUREKA_INSTANCE_PORT=8001 java $JVM_OPTS -jar /app/auth-service.jar &
AUTH_PID=$!

PORT=8002 EUREKA_INSTANCE_PORT=8002 java $JVM_OPTS -jar /app/exam-service.jar &
EXAM_PID=$!

trap 'kill "$AUTH_PID" "$EXAM_PID" 2>/dev/null || true' TERM INT

while kill -0 "$AUTH_PID" 2>/dev/null && kill -0 "$EXAM_PID" 2>/dev/null; do
  sleep 2
done

echo "One of the processes exited; stopping container." >&2
kill "$AUTH_PID" "$EXAM_PID" 2>/dev/null || true
exit 1
