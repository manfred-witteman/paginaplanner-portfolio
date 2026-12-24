#!/bin/sh
# Open only an existing locally hosted instance of the original application.
set -eu
PORT="${KRANT_PORT:-8765}"
case "$PORT" in ''|*[!0-9]*) echo "Invalid local port" >&2; exit 2 ;; esac
if [ "$PORT" -lt 1 ] || [ "$PORT" -gt 65535 ]; then echo "Invalid local port" >&2; exit 2; fi
URL="http://127.0.0.1:$PORT"
if ! curl --noproxy '*' -sS -o /dev/null --max-time 2 "$URL/"; then
  echo "No existing demo at $URL. Start the original private application first." >&2
  exit 1
fi
printf 'Opening existing local demo: %s\n' "$URL"
if command -v open >/dev/null 2>&1; then open "$URL"
elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL"
else echo "$URL"; fi
