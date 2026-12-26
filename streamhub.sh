#!/bin/sh
exec /app/lib/streamhub/streamhub --no-sandbox --disable-dev-shm-usage "$@"
