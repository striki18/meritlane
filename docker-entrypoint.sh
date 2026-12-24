#!/bin/sh
set -eu
DATA_DIR="${MERITLANE_DATA_DIR:-/data}"
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$DATA_DIR"
  chown -R node:node "$DATA_DIR"
  exec gosu node "$@"
fi
exec "$@"
