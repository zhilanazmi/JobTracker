# Deploy Umami (statistik pengunjung self-host)

Umami mencatat statistik pengunjung agregat untuk `jobtracker.zhillanazmi.id`,
terutama **sumber kunjungan**: referrer dan parameter UTM, jadi kunjungan dari
LinkedIn, Instagram, dan GitHub bisa dibedakan dengan presisi. Tanpa cookie,
tanpa fingerprinting, data tersimpan di VPS sendiri. Cloudflare Web Analytics
tetap jalan sebagai pembanding.

Arsitektur: container Umami + PostgreSQL via Docker Compose di VPS yang sama,
dashboard di `https://analytics.zhillanazmi.id` lewat Nginx reverse proxy.
Port Umami hanya terikat di `127.0.0.1:3001` (port 3000 sudah dipakai API
JobTracker), PostgreSQL tidak membuka port ke host sama sekali.

> Catatan versi: sejak Umami v3 hanya PostgreSQL yang didukung (MySQL
> dihapus), dan `APP_SECRET` wajib diset. Login pertama memakai akun bawaan
> `admin` / `umami` dan password wajib langsung diganti. Umami tidak punya
> pendaftaran publik; user baru hanya bisa dibuat admin dari dashboard.

## 1. DNS

Di dashboard Cloudflare, zone `zhillanazmi.id`, tambah record:

| Type | Name | Content | Proxy |
|---|---|---|---|
| A | `analytics` | IP VPS | Proxied (awan oranye) |

## 2. Cek Docker di VPS

```bash
docker --version
docker compose version
```

Kalau belum ada, install dari dokumentasi resmi Docker untuk Ubuntu
(https://docs.docker.com/engine/install/ubuntu/), lalu pastikan user kamu
bisa menjalankannya (`sudo usermod -aG docker $USER`, login ulang).

## 3. Siapkan folder dan secret

Secret dibuat di server dan tidak pernah masuk repo:

```bash
sudo mkdir -p /opt/umami
sudo chown "$USER:$USER" /opt/umami
cd /opt/umami
umask 077
cat > .env <<EOF
POSTGRES_PASSWORD=$(openssl rand -hex 24)
APP_SECRET=$(openssl rand -hex 32)
TWO_FACTOR_ENCRYPTION_KEY=$(openssl rand -hex 32)
EOF
chmod 600 .env
```

`APP_SECRET` dan `TWO_FACTOR_ENCRYPTION_KEY` jangan diganti setelah Umami
dipakai, supaya sesi dan secret 2FA yang sudah ada tidak rusak.

## 4. Docker Compose

Buat `/opt/umami/docker-compose.yml`:

```yaml
services:
  umami:
    image: ghcr.io/umami-software/umami:latest
    ports:
      - "127.0.0.1:3001:3000"
    environment:
      DATABASE_URL: postgresql://umami:${POSTGRES_PASSWORD}@db:5432/umami
      APP_SECRET: ${APP_SECRET:?Set APP_SECRET in .env}
      TWO_FACTOR_ENCRYPTION_KEY: ${TWO_FACTOR_ENCRYPTION_KEY}
      DISABLE_TELEMETRY: 1
    depends_on:
      db:
        condition: service_healthy
    init: true
    restart: unless-stopped
  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: umami
      POSTGRES_USER: umami
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - umami-db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U umami -d umami"]
      interval: 5s
      timeout: 5s
      retries: 10
    restart: unless-stopped
volumes:
  umami-db-data:
```

Jalankan dan cek:

```bash
cd /opt/umami
docker compose up -d
docker compose ps
curl -sI http://127.0.0.1:3001/ | head -1
```

Migrasi database jalan otomatis saat container pertama kali start; tunggu
sampai `curl` membalas `200` atau redirect. Kalau container restart terus,
lihat `docker compose logs umami`.

## 5. Nginx reverse proxy

Buat `/etc/nginx/sites-available/analytics`:

```nginx
server {
    listen 80;
    server_name analytics.zhillanazmi.id;

    client_max_body_size 1m;

    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Aktifkan, validasi, reload, lalu HTTPS dengan Certbot (plugin Nginx akan
menambah blok 443 dan HSTS; tambahkan header HSTS seperti site JobTracker
kalau belum ada):

```bash
sudo ln -s /etc/nginx/sites-available/analytics /etc/nginx/sites-enabled/analytics
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d analytics.zhillanazmi.id
```

Kalau challenge Certbot gagal karena proxy Cloudflare, matikan sementara
proxy untuk record `analytics` (awan abu-abu), jalankan Certbot, lalu
nyalakan lagi proxynya.

## 6. Login pertama dan amankan

1. Buka `https://analytics.zhillanazmi.id`, login `admin` / `umami`.
2. **Langsung ganti password** saat diminta (wajib di versi sekarang);
   pakai password panjang yang unik, simpan di password manager.
3. Aktifkan 2FA untuk akun admin kalau tersedia di Settings > Profile.
4. Tidak ada pendaftaran publik di Umami, jadi tidak ada yang perlu
   dimatikan; jangan buat user tambahan yang tidak perlu.

## 7. Tambah website dan ambil Website ID

Di dashboard Umami: **Settings > Websites > Add website**, Name bebas
(mis. `JobTracker`), Domain `jobtracker.zhillanazmi.id`. Setelah tersimpan,
buka **Edit** website itu dan salin **Website ID** (format UUID). ID ini
publik, tampil di HTML untuk semua pengunjung, bukan rahasia.

## 8. Pasang ID ke build web JobTracker

Tracker di kode membaca `VITE_UMAMI_WEBSITE_ID` saat build; tanpa ID tidak
ada script yang dimuat. Di VPS:

```bash
cd /var/www/JobTracker
git pull
VITE_UMAMI_WEBSITE_ID=<website-id-dari-dashboard> pnpm --filter @jam/web build
```

Supaya tidak lupa di deploy berikutnya, simpan ID-nya di file
`apps/web/.env.production.local` di VPS (tidak masuk repo):

```bash
echo "VITE_UMAMI_WEBSITE_ID=<website-id-dari-dashboard>" > apps/web/.env.production.local
pnpm --filter @jam/web build
```

Host tracker bisa diganti lewat `VITE_UMAMI_HOST` kalau subdomain berubah;
defaultnya `https://analytics.zhillanazmi.id`.

Terakhir, samakan baris CSP di Nginx site JobTracker dengan contoh terbaru di
`docs/DEPLOY-VPS-NGINX.md` (ada tambahan `https://analytics.zhillanazmi.id`
di `script-src` dan `connect-src`), atau jalankan:

```bash
sudo sed -i "s|https://static.cloudflareinsights.com;|https://static.cloudflareinsights.com https://analytics.zhillanazmi.id;|; s|https://cloudflareinsights.com;|https://cloudflareinsights.com https://analytics.zhillanazmi.id;|" "$(readlink -f /etc/nginx/sites-enabled/jobtracker)"
sudo nginx -t && sudo systemctl reload nginx
```

Tanpa izin CSP itu browser memblokir `script.js` dan kiriman datanya.

## 9. Verifikasi

1. Buka `https://jobtracker.zhillanazmi.id` dari browser biasa.
2. Di dashboard Umami buka website JobTracker, menu **Realtime**: kunjunganmu
   harus muncul dalam hitungan detik.
3. Tes UTM: buka tautan contoh di bawah dari browser, lalu cek laporan
   **UTM** / filter `utm_source` di dashboard.

## 10. Tautan UTM siap pakai

Pakai tautan ini di tempat kamu membagikan JobTracker, supaya sumbernya
tercatat presisi walaupun referrer hilang (mis. dari aplikasi Instagram):

- Profil/postingan LinkedIn:
  `https://jobtracker.zhillanazmi.id/?utm_source=linkedin&utm_medium=social&utm_campaign=portfolio`
- Bio Instagram:
  `https://jobtracker.zhillanazmi.id/?utm_source=instagram&utm_medium=social&utm_campaign=portfolio`
- README GitHub:
  `https://jobtracker.zhillanazmi.id/?utm_source=github&utm_medium=referral&utm_campaign=portfolio`

## Backup dan update

Data Umami ada di volume Docker `umami-db-data`. Backup berkala dengan dump:

```bash
cd /opt/umami
docker compose exec -T db pg_dump -U umami umami | gzip > "umami-$(date +%F).sql.gz"
```

Simpan file dump di luar VPS (mis. diunduh berkala). Restore: buat database
kosong lalu `gunzip -c <file> | docker compose exec -T db psql -U umami umami`.

Update Umami:

```bash
cd /opt/umami
docker compose pull
docker compose up -d
docker compose logs -f umami   # cek migrasi dan error, Ctrl+C untuk keluar
```

Backup dulu sebelum update besar, dan jangan ganti `APP_SECRET` saat update.
