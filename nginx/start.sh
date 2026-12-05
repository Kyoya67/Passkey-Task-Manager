#!/bin/sh
set -eu

certificate=/etc/letsencrypt/live/api.passkey-task-manager.kyo8.dev/fullchain.pem
private_key=/etc/letsencrypt/live/api.passkey-task-manager.kyo8.dev/privkey.pem
enabled=/etc/nginx/conf.d/https.conf
last_fingerprint=

nginx
trap 'nginx -s quit; exit 0' TERM INT

while :; do
    if [ -s "$certificate" ] && [ -s "$private_key" ]; then
        fingerprint="$(sha256sum "$certificate" "$private_key")"
        if [ "$fingerprint" != "$last_fingerprint" ]; then
            cp /etc/nginx/https.conf "$enabled"
            nginx -t && nginx -s reload
            last_fingerprint="$fingerprint"
        fi
    fi
    sleep 60 & wait $!
done
