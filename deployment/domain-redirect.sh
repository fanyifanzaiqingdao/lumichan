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

check_hosts() {
  for host in www.lumichantravel.com lumichantravel.com lumichan.com.cn www.lumichan.com.cn; do
    # Use public DNS and normal certificate validation. Never follow a redirect.
    result=$(curl -fsS --max-time 12 -o /dev/null -w '%{remote_ip}:%{http_code}' "https://$host/")
    [ "$result" = "$ip:200" ] || { echo "$host returned $result, expected $ip:200" >&2; exit 1; }
    # The default vhost may serve a 404 document with HTTP status 200.
    curl -fsS --max-time 12 "https://$host/" | grep -Fq 'id="lumichan-brand"' || {
      echo "$host is not serving the Lumichan homepage" >&2; exit 1;
    }
  done
}

check_pages() {
  for path in / /traveler/ /zh/ /journeys/ /traveler/services/; do
    canonical=$path
    [ "$path" != /traveler/ ] || canonical=/
    html=$(curl -fsS -i --max-time 12 "$target$path")
    if printf '%s\n' "$html" | grep -Eiq '^X-Robots-Tag:.*noindex|<meta name="robots" content="noindex'; then
      echo "$path blocks indexing" >&2; exit 1
    fi
    echo "$html" | grep -Fq "rel=\"canonical\" href=\"$target$canonical\"" || {
      echo "$path is missing its new canonical URL" >&2; exit 1;
    }
  done
  curl -fsS --max-time 12 "$target/robots.txt" | grep -Fx "Sitemap: $target/sitemap.xml"
  curl -fsS --max-time 12 "$target/sitemap.xml" | grep -F "<loc>$target/</loc>"
}

check_redirects() {
  for source in http://www.lumichantravel.com http://lumichantravel.com https://lumichantravel.com \
       http://lumichan.com.cn https://lumichan.com.cn http://www.lumichan.com.cn https://www.lumichan.com.cn; do
    for path in / '/zh/journeys/?src=site&lang=zh' /sitemap.xml; do
      result=$(curl -sS --max-time 12 -o /dev/null -w '%{http_code}:%{redirect_url}' "$source$path")
      [ "$result" = "301:$target$path" ] || { echo "$source$path returned $result" >&2; exit 1; }
    done
  done
  echo "New canonical site and public redirects verified"
}

case ${1:-check} in
  hosts) check_hosts ;;
  check) check_hosts; check_pages ;;
  verify) check_pages; check_redirects ;;
  enable)
    check_hosts
    check_pages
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
  *) echo "usage: sh domain-redirect.sh [hosts|check|enable|verify|disable]" >&2; exit 2 ;;
esac
