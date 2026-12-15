#!/bin/sh
# Runs when the web container starts (nginx's /docker-entrypoint.d hook).
# With no domain name there is no public certificate, so on first start this
# makes a small private certificate authority and, signed by it, a
# certificate for the addresses in TLS_SAN. Office computers trust the
# authority once (download /hr-ca.crt) and then see no warnings.
#
# Both live in the certs volume and are kept across restarts and updates.
# To use a company certificate instead, put server.crt and server.key in the
# volume; nothing is generated while they exist.
set -e
dir=/etc/nginx/certs
mkdir -p "$dir"
if [ -f "$dir/server.crt" ] && [ -f "$dir/server.key" ]; then
    exit 0
fi

san="${TLS_SAN:-IP:127.0.0.1,DNS:localhost}"
echo "tls-certificate: making a certificate for $san"
if [ ! -f "$dir/ca.crt" ]; then
    openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 3650 \
        -keyout "$dir/ca.key" -out "$dir/ca.crt" \
        -subj "/O=HR System/CN=HR System private CA" \
        -addext "basicConstraints=critical,CA:TRUE" \
        -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
fi
ext=$(mktemp)
printf 'subjectAltName=%s\nbasicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n' \
    "$san" > "$ext"
openssl req -newkey rsa:2048 -nodes -sha256 \
    -keyout "$dir/server.key" -out "$dir/server.csr" -subj "/O=HR System/CN=HR System" 2>/dev/null
# 825 days: the longest Apple devices accept for a server certificate.
openssl x509 -req -sha256 -days 825 -in "$dir/server.csr" \
    -CA "$dir/ca.crt" -CAkey "$dir/ca.key" -CAcreateserial \
    -extfile "$ext" -out "$dir/server.crt" 2>/dev/null
rm -f "$ext" "$dir/server.csr"
chmod 600 "$dir/server.key" "$dir/ca.key"
