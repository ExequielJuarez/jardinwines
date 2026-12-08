#!/usr/bin/env bash
# ==========================================================
# Instala Jardín Wines en un servidor NUEVO (DonWeb, Ubuntu 24.04 con Node y PM2).
#
#   Carpeta /var/www/jardinwines · PM2 "jardinwines" · puerto interno 3000
#   Base tienda_jardinwines con su propio usuario · Nginx en el puerto 80
#
# Antes (desde tu PC, en PowerShell) subí la base y las fotos a /root del servidor:
#   scp -P 5906 privado/subir-servidor/jardinwines-base.sql privado/subir-servidor/fotos-subidas.tar.gz root@IP:/root/
# Si no están, se instala la base desde cero (estructura + carga de productos).
#
# Uso (como root, dentro del servidor):
#   curl -fsSL https://raw.githubusercontent.com/ExequielJuarez/jardinwines/main/deploy/instalar-jardinwines.sh | bash
#   Con dominio (y https):  ... | bash -s -- jardinwines.com.ar
#
# Si la tienda ya está instalada, solo trae los cambios de GitHub y la reinicia.
# ==========================================================
set -euo pipefail

# Todo va dentro de main: así bash lee el script completo antes de empezar (seguro con curl | bash)
main() {

DOMINIO="${1:-}"
CARPETA="/var/www/jardinwines"
REPO="https://github.com/ExequielJuarez/jardinwines.git"
APP="jardinwines"
BASE="tienda_jardinwines"
USUARIO_BASE="jardinwines"
PUERTO=3000
SITIO="/etc/nginx/sites-available/$APP"
RESPALDO_BASE="/root/jardinwines-base.sql"
RESPALDO_FOTOS="/root/fotos-subidas.tar.gz"

paso() { printf '\n\033[1;33m▶ %s\033[0m\n' "$1"; }
ok() { printf '\033[1;32m✔ %s\033[0m\n' "$1"; }
[ "$(id -u)" -eq 0 ] || { echo "Correlo como root"; exit 1; }

# ── Ya instalada: actualizar ─────────────────────────────────
if [ -d "$CARPETA/.git" ] && [ -f "$CARPETA/.env" ]; then
  paso "Jardín Wines ya está instalada: traigo los cambios de GitHub"
  cd "$CARPETA"
  git pull --ff-only
  npm ci --omit=dev --no-audit --no-fund
  # Fotos de hasta 25 MB: Nginx tiene que dejar pasar formularios grandes
  if grep -q "client_max_body_size 20M" "$SITIO" 2>/dev/null; then
    sed -i "s/client_max_body_size 20M;/client_max_body_size 100M;/" "$SITIO" && nginx -t && systemctl reload nginx
  fi
  pm2 restart "$APP" --update-env
  pm2 save
  ok "Actualizada"
  exit 0
fi

IP="$(hostname -I | awk '{print $1}')"
DIRECCION="${DOMINIO:-$IP}"

paso "1/8 Programas que faltan (git, MariaDB, Nginx, Certbot)"
FALTAN=""
for paquete in git mariadb-server nginx certbot python3-certbot-nginx; do
  dpkg -s "$paquete" >/dev/null 2>&1 || FALTAN="$FALTAN $paquete"
done
if [ -n "$FALTAN" ]; then
  apt-get update -qq
  apt-get install -y -qq $FALTAN >/dev/null
  ok "Instalado:$FALTAN"
else
  ok "Ya estaba todo"
fi
command -v pm2 >/dev/null || npm install -g pm2 >/dev/null
systemctl enable --now mariadb >/dev/null 2>&1
node -v

paso "2/8 Memoria extra (swap de 2 GB) si no hay"
if [ "$(swapon --show | wc -l)" -eq 0 ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  ok "Swap de 2 GB activada"
else
  ok "Ya tenía swap"
fi

paso "3/8 Saco la app de ejemplo de DonWeb (usaba el puerto 3000)"
pm2 delete all >/dev/null 2>&1 || true
ok "PM2 limpio"

paso "4/8 Bajando el proyecto de GitHub"
mkdir -p /var/www
git clone -q "$REPO" "$CARPETA"
cd "$CARPETA"
npm ci --omit=dev --no-audit --no-fund

paso "5/8 Base de datos $BASE con su propio usuario"
CLAVE_BASE="$(openssl rand -hex 16)"
mysql -e "CREATE DATABASE IF NOT EXISTS $BASE CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
DROP USER IF EXISTS '$USUARIO_BASE'@'localhost';
CREATE USER '$USUARIO_BASE'@'localhost' IDENTIFIED BY '$CLAVE_BASE';
GRANT ALL PRIVILEGES ON $BASE.* TO '$USUARIO_BASE'@'localhost';
FLUSH PRIVILEGES;"

cat > .env <<EOF
NODE_ENV=production
HOST=127.0.0.1
PORT=$PUERTO
SESSION_SECRET=$(openssl rand -hex 32)
APP_URL=http://$DIRECCION

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=$USUARIO_BASE
DB_PASSWORD=$CLAVE_BASE
DB_NAME=$BASE
DB_TIMEZONE=-03:00
DB_POOL_MAX=5

# Datos para pagar por transferencia (completalos y reiniciá: pm2 restart jardinwines)
TRANSFERENCIA_ALIAS=
TRANSFERENCIA_CBU=
TRANSFERENCIA_TITULAR=
TRANSFERENCIA_BANCO=

SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=
SMTP_PASS=
MAIL_FROM=Jardín Wines <tu-cuenta@gmail.com>

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://$DIRECCION/auth/google/callback

MP_ACCESS_TOKEN=
MP_NOMBRE_TIENDA=Jardin Wines

TIENDA_DIRECCION=Junín 12, San Miguel de Tucumán
TIENDA_WHATSAPP=5493812113386
TIENDA_INSTAGRAM=https://www.instagram.com/jardinwinestuc/
TIENDA_HORARIOS=Lunes a sábado · consultá horarios por WhatsApp
TIENDA_TELEFONO=
TIENDA_EMAIL=
TIENDA_CUIT=
EOF
chmod 600 .env
ok "Base y .env listos (la clave de la base quedó solo en $CARPETA/.env)"

paso "6/8 Datos de la tienda"
if [ -f "$RESPALDO_BASE" ]; then
  mysql "$BASE" < "$RESPALDO_BASE"
  ok "Base cargada desde $RESPALDO_BASE (productos, categorías, catas y Ruta del Vino)"
else
  echo "No encontré $RESPALDO_BASE: instalo la base desde cero"
  npm run db:instalar
  node -e 'const db=require("./src/model/database/models");db.sequelize.authenticate().then(()=>require("./src/model/database/actualizar")()).then(()=>db.sequelize.close())'
  node database/importar/cargar-stock.js --cargar
  node database/importar/cargar-regalos.js --cargar
  node database/importar/limpiar-seguridad.js --cargar
fi
if [ -f "$RESPALDO_FOTOS" ]; then
  tar -xzf "$RESPALDO_FOTOS" -C public/img
  ok "Fotos subidas desde el panel copiadas"
fi

paso "7/8 Cuentas del panel (escribí las contraseñas; no se ven en pantalla)"
node database/importar/crear-admins.js < /dev/tty

pm2 start src/app.js --name "$APP"
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true
sleep 4
pm2 logs "$APP" --lines 10 --nostream || true

paso "8/8 Nginx (puerto 80)"
cat > "$SITIO" <<EOF
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name ${DOMINIO:-_};
    client_max_body_size 100M;

    location /admin/notificaciones/stream {
        proxy_pass http://127.0.0.1:$PUERTO;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_buffering off;
        proxy_read_timeout 1h;
    }

    location / {
        proxy_pass http://127.0.0.1:$PUERTO;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
rm -f /etc/nginx/sites-enabled/*
ln -sf "$SITIO" "/etc/nginx/sites-enabled/$APP"
nginx -t
systemctl reload nginx
ok "Nginx listo"

if [ -n "$DOMINIO" ]; then
  if certbot --nginx -d "$DOMINIO" --non-interactive --agree-tos --register-unsafely-without-email --redirect; then
    sed -i "s#^APP_URL=.*#APP_URL=https://$DOMINIO#; s#^GOOGLE_CALLBACK_URL=.*#GOOGLE_CALLBACK_URL=https://$DOMINIO/auth/google/callback#" .env
    pm2 restart "$APP" --update-env >/dev/null
    ok "https activado"
  else
    echo "⚠️  No se pudo sacar el certificado (¿el dominio ya apunta a $IP?). Probá después: certbot --nginx -d $DOMINIO --redirect"
  fi
fi

rm -f "$RESPALDO_BASE" "$RESPALDO_FOTOS"
printf '\n\033[1;32m══════════════════════════════════════════\033[0m\n'
ok "Jardín Wines publicada: http://$DIRECCION"
echo "Faltan los datos bancarios: nano $CARPETA/.env  →  TRANSFERENCIA_*  →  pm2 restart $APP"
pm2 status
}

main "$@"
