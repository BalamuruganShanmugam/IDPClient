#!/usr/bin/env bash
# Gate: 09-image-smoke (outer lane, runs after 08-docker-build)
#
# Starts bold-idp-client:harness and checks that nginx accepts the config it
# rendered from nginx.conf.template and serves the app shell at /.
#
# BOLDIDP_API_UPSTREAM points at a closed local port. nginx resolves the
# upstream host at start-up, so the default http://api:8080 would stop nginx
# when no "api" container exists. The placeholder is never contacted.
# The request runs inside the container (busybox wget) because a published
# host port can hang in some sandboxes.
#
# Exit 0 = pass. Exit 1 = fail. Exit 127 = docker not installed (NOT RUN).

set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

IMAGE="${SMOKE_IMAGE:-bold-idp-client:harness}"
NAME="bold-idp-client-smoke-$$"

command -v docker >/dev/null 2>&1 || { echo "docker not found on PATH" >&2; exit 127; }

if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  echo "FAIL: image $IMAGE does not exist. Run the 08-docker-build gate first." >&2
  exit 1
fi

cleanup() { docker rm -f "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT

if ! docker run -d --name "$NAME" -e BOLDIDP_API_UPSTREAM=http://127.0.0.1:9 "$IMAGE" >/dev/null; then
  echo "FAIL: the container did not start." >&2
  exit 1
fi

# Wait up to 30 seconds for nginx to answer.
body=""
for _ in $(seq 1 30); do
  if [ "$(docker inspect -f '{{.State.Running}}' "$NAME" 2>/dev/null)" != "true" ]; then
    echo "FAIL: the container exited during start-up. Container log:" >&2
    docker logs "$NAME" >&2 2>&1 | tail -40
    exit 1
  fi
  body=$(docker exec "$NAME" wget -qO- http://127.0.0.1/ 2>/dev/null) && break
  sleep 1
done

if ! docker exec "$NAME" nginx -t >/dev/null 2>&1; then
  echo "FAIL: nginx -t rejected the rendered configuration:" >&2
  docker exec "$NAME" nginx -t >&2 2>&1
  exit 1
fi

if ! printf '%s' "$body" | grep -q '<div id="root"'; then
  echo "FAIL: GET / did not return the app shell (no <div id=\"root\">). Container log:" >&2
  docker logs "$NAME" >&2 2>&1 | tail -40
  exit 1
fi

echo "PASS: $IMAGE passes nginx -t and serves the app shell at /."
