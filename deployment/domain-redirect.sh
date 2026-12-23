#!/bin/sh
# Run on the production host. The default action only checks cutover readiness.
set -eu
cd "$(dirname "$0")"
rule=$PWD/nginx-domain-redirect.conf
vhost=/www/server/panel/vhost/nginx
ip=43.156.247.210
active=$vhost/extension/$ip/lumichan-domain-redirect.conf
nginx=/www/server/nginx/sbin/nginx
target=https://www.lumichantravel.com

check_site() {
  for host in www.lumichantravel.com lumichantravel.com lumichan.com.cn www.lumichan.com.cn; do
    # Use public DNS and normal certificate validation. Never follow a redirect.
    result=$(curl -fsS --max-time 12 -o /dev/null -w '%{remote_ip}:%{http_code}' "https://$host/")
    [ "$result" = "$ip:200" ] || { echo "$host returned $result, expected $ip:200" >&2; exit 1; }
  done
  for path in / /traveler/ /zh/ /journeys/; do
    canonical=$path
    [ "$path" != /traveler/ ] || canonical=/
    html=$(curl -fsS --max-time 12 "$target$path")
    echo "$html" | grep -Fq "rel=\"canonical\" href=\"$target$canonical\"" || {
      echo "$path is missing its new canonical URL" >&2; exit 1;
    }
  done
  curl -fsS --max-time 12 "$target/robots.txt" | grep -Fx "Sitemap: $target/sitemap.xml"
  curl -fsS --max-time 12 "$target/sitemap.xml" | grep -F "<loc>$target/</loc>"
}

case ${1:-check} in
  check) check_site ;;
  enable)
    check_site
    grep -E '^[[:space:]]*server_name[[:space:]]' "$vhost/$ip.conf" | tr ';' ' ' | grep -Eq ' lumichantravel[.]com '
    "$nginx" -t
    # Never overwrite an existing rule. A failed reload leaves the old site serving.
    ln -s "$rule" "$active"
    if ! "$nginx" -t || ! "$nginx" -s reload; then
      unlink "$active"
      exit 1
    fi
    ;;
  disable)
    [ "$(readlink "$active")" = "$rule" ] || exit 1
    unlink "$active"
    "$nginx" -t && "$nginx" -s reload
    ;;
  *) echo "usage: sh domain-redirect.sh [check|enable|disable]" >&2; exit 2 ;;
esac
