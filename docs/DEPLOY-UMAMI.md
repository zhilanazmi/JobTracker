# Deploy Umami (statistik pengunjung self-host dengan Docker)

Umami mencatat statistik pengunjung agregat untuk `jobtracker.zhillanazmi.id`,
terutama **sumber kunjungan**: referrer dan parameter UTM, jadi kunjungan dari
LinkedIn, Instagram, dan GitHub bisa dibedakan dengan presisi. Tanpa cookie,
tanpa fingerprinting, data tersimpan di VPS sendiri. Cloudflare Web Analytics
tetap jalan sebagai pembanding.

Arsitektur: Umami dan PostgreSQL jalan sebagai container Docker Compose dari
image resmi yang sudah jadi, jadi VPS **tidak** perlu build Next.js yang rakus
memori. Dashboard di `https://analytics.zhillanazmi.id` lewat Nginx reverse
proxy. Umami hanya terikat di `127.0.0.1:3001` (port 3000 sudah dipakai API
JobTracker), PostgreSQL tidak membuka port apa pun ke host.

> Catatan versi dan memori: runbook ini memasang Umami **3.5.1** (rilis
> terbaru per 29 Desember 2026), di-pin ke tag
> `ghcr.io/umami-software/umami:3.5.1` supaya deploy bisa diulang persis.
> Sejak v3 hanya PostgreSQL yang didukung (minimum v12.14; Compose resmi
> memakai `postgres:15-alpine`), `APP_SECRET` wajib diset, dan login pertama
> memakai akun bawaan `admin` / `umami` yang sejak v3.5.0 passwordnya wajib
> langsung diganti. Umami tidak punya pendaftaran publik; user baru hanya bisa
> dibuat admin dari dashboard.
>
> VPS target hanya punya RAM 1,9 GiB dengan swap lama yang sudah hampir
> penuh, jadi runbook ini menambah swapfile kedua dan membatasi memori kedua
> container (Umami 512 MB, PostgreSQL 256 MB) supaya analytics tidak pernah
> mengganggu JobTracker. Secret dibuat di server, tidak pernah ditampilkan,
> dan tidak masuk repo.

## 1. DNS

Sudah dibuat: record A `analytics` di zone `zhillanazmi.id` menunjuk IP VPS
dengan proxy Cloudflare aktif (awan oranye). Kalau suatu saat dibuat ulang:

| Type | Name | Content | Proxy |
|---|---|---|---|
| A | `analytics` | IP VPS | Proxied (awan oranye) |

## 2. Cek pemakai memori dan tambah swap

Lihat dulu proses apa yang paling banyak memakai RAM, supaya tahu kondisi
awal sebelum menambah service:

```bash
ps aux --sort=-%mem | head -12
free -h
swapon --show
```

Swap lama (`/swap.img`, 1,9 GiB) sudah hampir penuh, jadi tambah swapfile
kedua sebesar 2 GB. Disk masih lega (13 GB), jadi ini aman:

```bash
sudo fallocate -l 2G /swapfile2
sudo chmod 600 /swapfile2
sudo mkswap /swapfile2
sudo swapon /swapfile2
echo '/swapfile2 none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

Baris `Swap:` sekarang harus menunjukkan total sekitar 3,9 GiB.

## 3. Install Docker Engine dan Compose plugin

Dari repository apt resmi Docker (bukan paket `docker.io` dari Ubuntu).
Hapus dulu paket yang konflik kalau ada, lalu pasang:

```bash
for pkg in docker.io docker-doc docker-compose docker-compose-v2 podman-docker containerd runc; do sudo apt-get remove -y $pkg; done
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
```

Supaya perintah `docker` bisa jalan tanpa `sudo`, masukkan user `ubuntu` ke
grup `docker`, lalu **logout dan login lagi** (atau buka sesi SSH baru) supaya
keanggotaan grupnya berlaku:

```bash
sudo usermod -aG docker ubuntu
```

Catatan keamanan: anggota grup `docker` setara root di mesin ini. Kalau tidak
mau, lewati langkah itu dan awali semua perintah `docker` di bawah dengan
`sudo`. Verifikasi:

```bash
docker --version
docker compose version
docker run --rm hello-world
```

## 4. Folder, secret, dan Compose

Buat folder kerja dan file `.env` berisi secret yang dibuat di server.
`umask 077` membuat file-nya langsung hanya bisa dibaca pemiliknya:

```bash
sudo mkdir -p /opt/umami
sudo chown ubuntu:ubuntu /opt/umami
cd /opt/umami
umask 077
cat > .env <<EOF
POSTGRES_PASSWORD=$(openssl rand -hex 24)
APP_SECRET=$(openssl rand -hex 32)
TWO_FACTOR_ENCRYPTION_KEY=$(openssl rand -hex 32)
EOF
chmod 600 .env
```

Jangan tampilkan isi `.env` di chat atau terminal yang dibagikan, dan jangan
ganti `APP_SECRET` / `TWO_FACTOR_ENCRYPTION_KEY` setelah Umami dipakai, supaya
sesi login dan secret 2FA yang sudah ada tidak rusak. `POSTGRES_PASSWORD`
juga jangan diganti sembarangan: image PostgreSQL hanya membacanya saat
volume masih kosong.

Buat `docker-compose.yml`:

```yaml
name: umami

services:
  umami:
    image: ghcr.io/umami-software/umami:3.5.1
    restart: unless-stopped
    init: true
    ports:
      - "127.0.0.1:3001:3000"
    environment:
      DATABASE_URL: postgresql://umami:${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD in .env}@db:5432/umami
      APP_SECRET: ${APP_SECRET:?set APP_SECRET in .env}
      TWO_FACTOR_ENCRYPTION_KEY: ${TWO_FACTOR_ENCRYPTION_KEY:?set TWO_FACTOR_ENCRYPTION_KEY in .env}
      DISABLE_TELEMETRY: "1"
      TRUSTED_PROXIES: private
      TZ: UTC
    depends_on:
      db:
        condition: service_healthy
    mem_limit: 512m
    memswap_limit: 1g
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"

  db:
    image: postgres:15-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: umami
      POSTGRES_USER: umami
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD in .env}
      TZ: UTC
      PGTZ: UTC
    volumes:
      - umami-db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U umami -d umami"]
      interval: 5s
      timeout: 5s
      retries: 10
    mem_limit: 256m
    memswap_limit: 512m
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"

volumes:
  umami-db-data:
```

Hal yang sengaja diatur di file itu:

- Port hanya `127.0.0.1:3001`, jadi Umami tidak bisa diakses langsung dari
  internet; satu-satunya jalan masuk adalah Nginx. PostgreSQL tidak
  menerbitkan port sama sekali, hanya bisa dijangkau container Umami.
- `mem_limit` + `memswap_limit` membatasi total RAM+swap kedua container
  (Umami 512 MB + 512 MB swap, PostgreSQL 256 MB + 256 MB swap) supaya
  analytics tidak merebut memori JobTracker di VPS 2 GB ini.
- `TRUSTED_PROXIES=private` membuat Umami membaca IP pengunjung asli dari
  `X-Forwarded-For` yang diteruskan Nginx (jaringan bridge Docker termasuk
  range privat), bukan alamat internal container.
- Rotasi log `json-file` 10 MB × 3 file per container, supaya log tidak
  menghabiskan disk.

## 5. Jalankan dan cek

```bash
cd /opt/umami
docker compose up -d
docker compose ps
docker compose logs -f umami
```

Start pertama membuat semua tabel database dan akun bawaan `admin` / `umami`;
tunggu sampai log menunjukkan Umami siap, lalu keluar dari log dengan
`Ctrl+C` (container tetap jalan). Cek dari host:

```bash
curl -sI http://127.0.0.1:3001/ | head -1
docker stats --no-stream
```

`curl` harus membalas `200` atau redirect, dan `docker stats` menunjukkan
pemakaian memori kedua container di bawah batasnya.

## 6. Nginx reverse proxy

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

## 7. Login pertama dan amankan

1. Buka `https://analytics.zhillanazmi.id`, login `admin` / `umami`.
2. **Langsung ganti password** saat diminta (wajib sejak v3.5.0); pakai
   password panjang yang unik, simpan di password manager.
3. Aktifkan 2FA untuk akun admin di Settings > Profile
   (`TWO_FACTOR_ENCRYPTION_KEY` sudah disiapkan di file env).
4. Tidak ada pendaftaran publik di Umami, jadi tidak ada yang perlu
   dimatikan; jangan buat user tambahan yang tidak perlu.

## 8. Tambah website dan ambil Website ID

Di dashboard Umami: **Settings > Websites > Add website**, Name bebas
(mis. `JobTracker`), Domain `jobtracker.zhillanazmi.id`. Setelah tersimpan,
buka **Edit** website itu dan salin **Website ID** (format UUID). ID ini
publik, tampil di HTML untuk semua pengunjung, bukan rahasia.

## 9. Pasang ID ke build web JobTracker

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

## 10. Verifikasi

1. Buka `https://jobtracker.zhillanazmi.id` dari browser biasa.
2. Di dashboard Umami buka website JobTracker, menu **Realtime**: kunjunganmu
   harus muncul dalam hitungan detik.
3. Tes UTM: buka tautan contoh di bawah dari browser, lalu cek laporan
   **UTM** / filter `utm_source` di dashboard.

## 11. Tautan UTM siap pakai

Pakai tautan ini di tempat kamu membagikan JobTracker, supaya sumbernya
tercatat presisi walaupun referrer hilang (mis. dari aplikasi Instagram):

- Profil/postingan LinkedIn:
  `https://jobtracker.zhillanazmi.id/?utm_source=linkedin&utm_medium=social&utm_campaign=portfolio`
- Bio Instagram:
  `https://jobtracker.zhillanazmi.id/?utm_source=instagram&utm_medium=social&utm_campaign=portfolio`
- README GitHub:
  `https://jobtracker.zhillanazmi.id/?utm_source=github&utm_medium=referral&utm_campaign=portfolio`

## Backup

Data Umami ada di volume `umami-db-data`. Backup berkala dengan dump dari
container database:

```bash
cd /opt/umami
docker compose exec -T db pg_dump -U umami umami | gzip > ~/umami-$(date +%F).sql.gz
```

Simpan file dump dan salinan `.env` di luar VPS. Restore ke database kosong:
`gunzip -c <file> | docker compose exec -T db psql -U umami umami`.

## Update Umami

Baca release notes versi tujuan dulu, backup database, lalu ganti tag image
di `docker-compose.yml` (mis. dari `3.5.1` ke versi berikutnya), pull, dan
recreate container. Migrasi database versi baru jalan saat container start.
Jangan ganti `APP_SECRET` saat update.

```bash
cd /opt/umami
docker compose exec -T db pg_dump -U umami umami | gzip > ~/umami-$(date +%F).sql.gz
# edit tag image umami di docker-compose.yml ke versi tujuan
docker compose pull umami
docker compose up -d
docker compose logs -f umami
```

## Menghapus bersih

Kalau Umami mau dicabut: backup dulu kalau datanya masih mau disimpan, lalu

```bash
cd /opt/umami
docker compose down -v        # -v ikut menghapus volume database
sudo rm -rf /opt/umami
sudo rm /etc/nginx/sites-enabled/analytics /etc/nginx/sites-available/analytics
sudo nginx -t && sudo systemctl reload nginx
```

Lalu hapus record DNS `analytics` di Cloudflare dan kosongkan
`VITE_UMAMI_WEBSITE_ID` dari `apps/web/.env.production.local` sebelum build
web berikutnya. Swapfile kedua dan Docker boleh dibiarkan, keduanya berguna
untuk service lain; kalau Docker juga mau dicabut,
`sudo apt-get purge -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin`
lalu hapus `/var/lib/docker` secara manual.
