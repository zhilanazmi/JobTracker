# Deploy Umami (statistik pengunjung self-host dari source)

Umami mencatat statistik pengunjung agregat untuk `jobtracker.zhillanazmi.id`,
terutama **sumber kunjungan**: referrer dan parameter UTM, jadi kunjungan dari
LinkedIn, Instagram, dan GitHub bisa dibedakan dengan presisi. Tanpa cookie,
tanpa fingerprinting, data tersimpan di VPS sendiri. Cloudflare Web Analytics
tetap jalan sebagai pembanding.

Arsitektur: Umami dipasang **dari source** (clone repo resmi, build dengan
pnpm) dan jalan sebagai service systemd `umami.service`, sama seperti API
JobTracker. Database PostgreSQL dari apt. Dashboard di
`https://analytics.zhillanazmi.id` lewat Nginx reverse proxy. Umami hanya
terikat di `127.0.0.1:3001` (port 3000 sudah dipakai API JobTracker),
PostgreSQL hanya mendengarkan di localhost bawaan apt.

> Catatan versi: runbook ini memasang Umami **v3.5.1** (rilis terbaru per
> 29 Desember 2026), di-pin ke tag itu supaya deploy bisa diulang persis.
> Sejak v3 hanya PostgreSQL yang didukung (minimum v12.14; versi dari apt
> Ubuntu saat ini jauh di atas itu), Node.js minimum 20.19 (22 LTS
> disarankan), dan `APP_SECRET` wajib diset. Login pertama memakai akun
> bawaan `admin` / `umami` dan sejak v3.5.0 password wajib langsung diganti
> sebelum bisa lanjut. Umami tidak punya pendaftaran publik; user baru hanya
> bisa dibuat admin dari dashboard.
>
> Jalankan langkah 3 sampai 6 dalam **satu sesi terminal yang sama**, karena
> password database dibuat sebagai variabel shell dan dipakai lagi saat
> menulis file env. Secret tidak pernah ditampilkan dan tidak masuk repo.

## 1. DNS

Di dashboard Cloudflare, zone `zhillanazmi.id`, tambah record:

| Type | Name | Content | Proxy |
|---|---|---|---|
| A | `analytics` | IP VPS | Proxied (awan oranye) |

## 2. Cek Node, pnpm, dan memori

```bash
node -v    # harus >= 20.19, idealnya 22 LTS (sudah ada untuk JobTracker)
pnpm -v    # /usr/bin/pnpm, sudah ada untuk JobTracker
free -h
swapon --show
```

Build Umami (Next.js) rakus memori dan bisa gagal di VPS kecil. Kalau RAM
di bawah 4 GB dan belum ada swap, tambah swapfile 2 GB dulu:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 3. PostgreSQL dari apt

```bash
sudo apt update
sudo apt install -y postgresql git
sudo systemctl enable --now postgresql
```

Buat user dan database Umami. Password dibuat di server dan hanya hidup di
variabel shell sesi ini, lalu masuk ke file env di langkah 5:

```bash
DB_PASS=$(openssl rand -hex 24)
sudo -u postgres psql -v ON_ERROR_STOP=1 \
  -c "CREATE USER umami WITH PASSWORD '$DB_PASS';" \
  -c "CREATE DATABASE umami OWNER umami;" \
  -c "ALTER DATABASE umami SET timezone TO 'UTC';"
```

Timezone UTC disarankan dokumentasi resmi Umami supaya timestamp konsisten.

## 4. User sistem dan clone source

Service jalan sebagai user sistem khusus `umami` dengan home sungguhan di
`/opt/umami`, supaya pnpm punya tempat untuk cache/store-nya (user tanpa
home yang bisa ditulis adalah penyebab error pnpm yang pernah terjadi pada
`www-data`):

```bash
sudo useradd --system --home-dir /opt/umami --create-home --shell /usr/sbin/nologin umami
sudo -u umami git clone --branch v3.5.1 --depth 1 https://github.com/umami-software/umami.git /opt/umami/app
```

## 5. File env

Secret dibuat di server, file hanya bisa dibaca user `umami`:

```bash
umask 077
sudo -u umami tee /opt/umami/app/.env > /dev/null <<EOF
DATABASE_URL=postgresql://umami:${DB_PASS}@127.0.0.1:5432/umami
APP_SECRET=$(openssl rand -hex 32)
TWO_FACTOR_ENCRYPTION_KEY=$(openssl rand -hex 32)
HOSTNAME=127.0.0.1
PORT=3001
DISABLE_TELEMETRY=1
TRUSTED_PROXIES=loopback
EOF
sudo chmod 600 /opt/umami/app/.env
unset DB_PASS
```

`APP_SECRET` dan `TWO_FACTOR_ENCRYPTION_KEY` jangan diganti setelah Umami
dipakai, supaya sesi login dan secret 2FA yang sudah ada tidak rusak.
`TRUSTED_PROXIES=loopback` membuat Umami membaca IP pengunjung dari
`X-Forwarded-For` yang diteruskan Nginx lokal, bukan alamat loopback-nya.

## 6. Install dan build

Jalankan sebagai user `umami` dengan `HOME` menunjuk home-nya:

```bash
cd /opt/umami/app
sudo -u umami env HOME=/opt/umami pnpm install --frozen-lockfile
sudo -u umami env HOME=/opt/umami pnpm build
```

Build pertama sekaligus membuat semua tabel database (migrasi Prisma jalan
di dalam `pnpm build`) dan akun login bawaan `admin` / `umami`. Build ini
yang paling lama dan paling rakus memori; kalau mati karena OOM, cek lagi
swap di langkah 2 lalu ulangi `pnpm build`.

## 7. Service systemd

Buat `/etc/systemd/system/umami.service`:

```ini
[Unit]
Description=Umami analytics
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=simple
User=umami
Group=umami
WorkingDirectory=/opt/umami/app
EnvironmentFile=/opt/umami/app/.env
Environment=HOME=/opt/umami
Environment=NODE_ENV=production
ExecStart=/usr/bin/pnpm run start:env
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ReadWritePaths=/opt/umami
ProtectHome=true
ProtectKernelTunables=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true

[Install]
WantedBy=multi-user.target
```

`start:env` adalah perintah resmi Umami untuk bind ke `HOSTNAME`/`PORT`
dari file env, jadi Umami hanya mendengarkan di `127.0.0.1:3001`.
Aktifkan dan cek:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now umami
systemctl status umami --no-pager
curl -sI http://127.0.0.1:3001/ | head -1
```

`curl` harus membalas `200` atau redirect. Kalau service gagal start, lihat
`journalctl -u umami -n 50 --no-pager`.

## 8. Nginx reverse proxy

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
        proxy_set_header X-Forwarded-For $http_cf_connecting_ip;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

`X-Forwarded-For` diisi dari `CF-Connecting-IP` supaya IP pengunjung asli
yang tercatat, bukan IP edge Cloudflare, dan tidak bisa dipalsukan pengunjung
selama origin hanya menerima trafik dari Cloudflare.

Aktifkan, validasi, reload, lalu HTTPS dengan Certbot (plugin Nginx akan
menambah blok 443; tambahkan header HSTS seperti site JobTracker kalau
belum ada):

```bash
sudo ln -s /etc/nginx/sites-available/analytics /etc/nginx/sites-enabled/analytics
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d analytics.zhillanazmi.id
```

Kalau challenge Certbot gagal karena proxy Cloudflare, matikan sementara
proxy untuk record `analytics` (awan abu-abu), jalankan Certbot, lalu
nyalakan lagi proxynya.

## 9. Login pertama dan amankan

1. Buka `https://analytics.zhillanazmi.id`, login `admin` / `umami`.
2. **Langsung ganti password** saat diminta (wajib sejak v3.5.0); pakai
   password panjang yang unik, simpan di password manager.
3. Aktifkan 2FA untuk akun admin di Settings > Profile
   (`TWO_FACTOR_ENCRYPTION_KEY` sudah disiapkan di file env).
4. Tidak ada pendaftaran publik di Umami, jadi tidak ada yang perlu
   dimatikan; jangan buat user tambahan yang tidak perlu.

## 10. Tambah website dan ambil Website ID

Di dashboard Umami: **Settings > Websites > Add website**, Name bebas
(mis. `JobTracker`), Domain `jobtracker.zhillanazmi.id`. Setelah tersimpan,
buka **Edit** website itu dan salin **Website ID** (format UUID). ID ini
publik, tampil di HTML untuk semua pengunjung, bukan rahasia.

## 11. Pasang ID ke build web JobTracker

Merge PR ini dulu, lalu di VPS. Tracker di kode membaca
`VITE_UMAMI_WEBSITE_ID` saat build; tanpa ID tidak ada script yang dimuat.
Simpan ID-nya di `apps/web/.env.production.local` (tidak masuk repo) supaya
deploy berikutnya tidak lupa:

```bash
cd /var/www/JobTracker
git pull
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

## 12. Verifikasi

1. Buka `https://jobtracker.zhillanazmi.id` dari browser biasa.
2. Di dashboard Umami buka website JobTracker, menu **Realtime**: kunjunganmu
   harus muncul dalam hitungan detik.
3. Tes UTM: buka tautan contoh di bawah dari browser, lalu cek laporan
   **UTM** / filter `utm_source` di dashboard.

## 13. Tautan UTM siap pakai

Pakai tautan ini di tempat kamu membagikan JobTracker, supaya sumbernya
tercatat presisi walaupun referrer hilang (mis. dari aplikasi Instagram):

- Profil/postingan LinkedIn:
  `https://jobtracker.zhillanazmi.id/?utm_source=linkedin&utm_medium=social&utm_campaign=portfolio`
- Bio Instagram:
  `https://jobtracker.zhillanazmi.id/?utm_source=instagram&utm_medium=social&utm_campaign=portfolio`
- README GitHub:
  `https://jobtracker.zhillanazmi.id/?utm_source=github&utm_medium=referral&utm_campaign=portfolio`

## Backup

Data Umami ada di database PostgreSQL `umami`. Backup berkala dengan dump:

```bash
sudo -u postgres pg_dump umami | gzip > ~/umami-$(date +%F).sql.gz
```

Simpan file dump di luar VPS (mis. diunduh berkala). Restore ke database
kosong: `gunzip -c <file> | sudo -u postgres psql umami`.

## Update Umami

Baca release notes versi tujuan dulu, backup database, lalu pindah tag,
install, build, restart. Ganti `v3.5.1` dengan tag rilis yang dituju:

```bash
sudo -u postgres pg_dump umami | gzip > ~/umami-$(date +%F).sql.gz
sudo systemctl stop umami
cd /opt/umami/app
sudo -u umami git fetch --tags
sudo -u umami git checkout v3.5.1
sudo -u umami env HOME=/opt/umami pnpm install --frozen-lockfile
sudo -u umami env HOME=/opt/umami pnpm build
sudo systemctl start umami
journalctl -u umami -n 50 --no-pager
```

`pnpm build` menjalankan migrasi database versi baru. Jangan ganti
`APP_SECRET` saat update. Kalau build gagal, service tetap berhenti sampai
build berhasil; checkout kembali tag sebelumnya, build ulang, lalu start.
