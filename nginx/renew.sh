#!/bin/sh
set -eu

domain=api.passkey-task-manager.kyo8.dev
while :; do
    if [ ! -s "/etc/letsencrypt/live/$domain/fullchain.pem" ]; then
        if certbot certonly --webroot -w /var/www/certbot -d "$domain" \
            --non-interactive --agree-tos --register-unsafely-without-email; then
            sleep 43200
        else
            sleep 300
        fi
    else
        certbot renew --non-interactive || true
        sleep 43200
    fi
done
