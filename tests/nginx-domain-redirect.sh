#!/bin/sh
# Exercise the actual Nginx rewrite module without opening any TCP ports.
set -eu
rule=${1:-"$(dirname "$0")/../deployment/nginx-domain-redirect.conf"}
nginx=${NGINX_BIN:-nginx}
work=$(mktemp -d /tmp/lumi-301.XXXXXXXX)
trap 'if [ -n "${pid:-}" ]; then kill "$pid" 2>/dev/null || true; wait "$pid" || true; fi; rm -rf "$work"' EXIT
cp "$rule" "$work/rule.conf"
cd "$work"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost \
  -addext subjectAltName=DNS:localhost -keyout test.key -out test.crt 2>cert.log
cat > nginx.conf <<'EOF'
daemon off;
master_process off;
pid test.pid;
error_log stderr;
events {}
http {
    access_log off;
    server {
        listen unix:http.sock;
        listen unix:https.sock ssl;
        ssl_certificate test.crt;
        ssl_certificate_key test.key;
        include rule.conf;
        location / { return 204; }
    }
}
EOF
"$nginx" -e stderr -p "$work/" -c nginx.conf -t
"$nginx" -e stderr -p "$work/" -c nginx.conf &
pid=$!
for i in 1 2 3 4 5; do
  [ -S https.sock ] && break
  sleep 0.2
done
total=0
check() {
  scheme=$1 host=$2 path=$3 method=$4 expected=$5
  if [ "$method" = HEAD ]; then set -- --head; else set -- --request "$method"; fi
  result=$(curl --noproxy '*' --unix-socket "$scheme.sock" --cacert test.crt \
    -sS --max-time 3 --path-as-is "$@" -H "Host: $host" \
    -o /dev/null -w '%{http_code}:%{redirect_url}' "$scheme://localhost$path")
  if [ "$result" != "$expected" ]; then
    echo "$method $scheme://$host$path got $result, expected $expected" >&2
    exit 1
  fi
  total=$((total+1))
}
target=https://www.lumichantravel.com
for scheme in http https; do
  for host in lumichan.com.cn www.lumichan.com.cn lumichantravel.com; do
    for path in / /traveler '/zh/journeys/?x=1&x=2' '/traveler/services/?q=%E6%88%90%E9%83%BD%2F%2B' /sitemap.xml; do
      check "$scheme" "$host" "$path" GET "301:$target$path"
    done
    check "$scheme" "$host" / HEAD "301:$target/"
    check "$scheme" "$host" /traveler/ POST 204:
    for path in /.well-known/acme-challenge/test /api/info.php /admin/ /support /assets/index.js; do
      check "$scheme" "$host" "$path" GET 204:
    done
  done
  for host in test.lumichan.com.cn lumichan.com.cn.invalid 43.156.247.210; do
    check "$scheme" "$host" / GET 204:
  done
done
check https lumichan.com.cn '/traveler?chat=1' GET 204:
check https www.lumichan.com.cn '/traveler/?chat=1' GET 204:
check http www.lumichantravel.com /guide/ GET "301:$target/guide/"
check https www.lumichantravel.com /guide/ GET 204:
echo "$total domain redirect checks passed"
