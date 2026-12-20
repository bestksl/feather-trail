#!/bin/sh
# Exercise the actual Nginx location snippet with an isolated dummy room.
set -eu
cd "$(dirname "$0")"
docker run --rm --network none -i \
    -v "$PWD/cloud-save-isolated.locations.conf.example:/cloud.locations:ro" \
    -v "$PWD/live.locations.conf.example:/live.locations:ro" \
    nginx:1.28-alpine sh -eu <<'CONTAINER'
cat > /tmp/cloud-nginx.conf <<'NGINX'
pid /tmp/cloud-nginx.pid;
error_log stderr;
events {}
http {
    access_log off;
    server {
        listen 127.0.0.1:18769;
        location /api/ {
            if ($http_x_cloud_relay_secret != "") { return 418; }
            if ($http_x_cloud_wechat_openid != "") { return 418; }
            return 200 "room\n";
        }
    }
    server {
        listen 127.0.0.1:8080;
        include /cloud.locations;
        include /live.locations;
    }
}
NGINX
nginx -t -c /tmp/cloud-nginx.conf
nginx -c /tmp/cloud-nginx.conf
trap 'nginx -s quit -c /tmp/cloud-nginx.conf' EXIT
check() {
    wanted=$1
    path=$2
    shift 2
    result=$(wget -S -O /dev/null "$@" "http://127.0.0.1:8080$path" 2>&1 || :)
    code=$(printf '%s\n' "$result" | awk '/HTTP\// {print $2; exit}')
    [ "$code" = "$wanted" ] || { printf '%s got %s, expected %s\n' "$path" "$code" "$wanted" >&2; exit 1; }
}
check 200 /api/me
for path in link/preview link/confirm web/album; do
    check 200 "/api/cloud/v1/$path" --post-data '{}' \
        --header 'X-Cloud-Relay-Secret: rejected-input' \
        --header 'X-Cloud-Wechat-OpenID: rejected-input'
done
check 200 /api/cloud/v1/web/album
for path in session status link/start link/state link/final save logout web/album/ '%73ave'; do
    check 404 "/api/cloud/v1/$path"
done
check 404 /api/cloud/v1/save --post-data '{}'
printf '%s\n' 'PASS Nginx exact Web paths, identity header stripping and private route denial'
CONTAINER
