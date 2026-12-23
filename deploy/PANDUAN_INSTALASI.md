# Panduan Instalasi RENDIKLAT di Server Sendiri

Panduan ini menjelaskan cara menjalankan aplikasi RENDIKLAT (Rencana Pembelajaran Pusdiklat UPDL Semarang) di luar Emergent: di server kantor (lokal / on-premise), di komputer Windows, atau di server cloud.

---

## Daftar Isi

1. [Gambaran Aplikasi](#1-gambaran-aplikasi)
2. [Persiapan Umum (wajib untuk semua opsi)](#2-persiapan-umum)
3. [Opsi A: Docker (direkomendasikan)](#3-opsi-a-docker-direkomendasikan)
4. [Opsi B: Ubuntu / Debian tanpa Docker](#4-opsi-b-ubuntu--debian-tanpa-docker)
5. [Opsi C: Windows tanpa Docker](#5-opsi-c-windows-tanpa-docker)
6. [Opsi D: Server Cloud (VPS) + MongoDB Atlas](#6-opsi-d-server-cloud-vps--mongodb-atlas)
7. [Opsi E: Layanan Hosting Siap Pakai (Render / Railway)](#7-opsi-e-layanan-hosting-siap-pakai)
8. [Memindahkan Data dari Aplikasi Live](#8-memindahkan-data-dari-aplikasi-live)
9. [HTTPS (gembok hijau)](#9-https)
10. [Backup Otomatis](#10-backup-otomatis)
11. [Memperbarui Aplikasi ke Versi Baru](#11-memperbarui-aplikasi)
12. [Keamanan](#12-keamanan)
13. [Mengatasi Masalah](#13-mengatasi-masalah)

---

## 1. Gambaran Aplikasi

Aplikasi terdiri dari 3 bagian:

| Bagian | Teknologi | Fungsi |
|---|---|---|
| Tampilan web (frontend) | React (hasil build berupa file statis) | Halaman yang dibuka di browser |
| Server aplikasi (backend) | Python 3.11 + FastAPI, port 8001 | Login, jadwal, honor, export Excel |
| Database | MongoDB 7 | Menyimpan semua data |

Alur akses:

```
Browser  ──►  Nginx (port 80/443)
                ├── alamat /api/...  ──►  Backend (port 8001)  ──►  MongoDB (port 27017)
                └── alamat lainnya   ──►  file tampilan web (index.html)
```

Aplikasi **tidak membutuhkan layanan Emergent apa pun** saat dijalankan sendiri: login, export Excel dan semua fitur berjalan penuh di server Anda.

### Kebutuhan minimal server

| Komponen | Minimal | Disarankan |
|---|---|---|
| CPU | 2 core | 4 core |
| RAM | 2 GB (Docker 4 GB) | 4–8 GB |
| Disk | 20 GB | 50 GB SSD (untuk backup) |
| Sistem operasi | Ubuntu 22.04/24.04, Debian 12, Windows 10/11/Server 2019+ | Ubuntu 24.04 LTS |

---

## 2. Persiapan Umum

### 2.1 Ambil kode aplikasi

1. Di chat Emergent, klik tombol **+** di kotak pesan, lalu **Save to GitHub** (khusus paket berbayar; lakukan sebelum langganan berhenti).
2. Di server, unduh kode:
   ```bash
   git clone https://github.com/<akun-anda>/<nama-repo>.git rendiklat
   cd rendiklat
   ```
   Bisa juga unduh ZIP dari GitHub (tombol **Code → Download ZIP**) lalu ekstrak.

Struktur folder penting:

```
rendiklat/
├── backend/            server.py, seed_data.json, users_seed.json
├── frontend/           kode tampilan web (React)
└── deploy/             file instalasi (panduan ini, Docker, Nginx)
    ├── PANDUAN_INSTALASI.md
    ├── docker-compose.yml
    ├── backend.Dockerfile
    ├── frontend.Dockerfile
    ├── nginx.conf
    ├── requirements-selfhost.txt
    └── .env.example
```

### 2.2 Siapkan pengaturan (environment variable)

| Nama | Isi | Contoh |
|---|---|---|
| `MONGO_URL` | Alamat database MongoDB | `mongodb://localhost:27017` |
| `DB_NAME` | Nama database | `rendiklat` |
| `JWT_SECRET` | Kunci rahasia login, teks acak panjang | hasil perintah di bawah |
| `ADMIN_EMAIL` | Email akun admin | `admin@plnupdlsemarang.com` |
| `ADMIN_PASSWORD` | Password akun admin | (password admin Anda) |
| `CORS_ORIGINS` | Alamat yang boleh mengakses API | `*` (aman bila tampilan & API satu alamat) |

Buat `JWT_SECRET` acak:

```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

Nilai yang sedang dipakai di aplikasi live bisa dilihat di Emergent: **Republish → tab Secrets → View & edit**. Alamat database live ada di **System keys / tab Database** (dipakai untuk memindahkan data, lihat [bagian 8](#8-memindahkan-data-dari-aplikasi-live)).

### 2.3 Hal yang perlu diketahui saat server menyala

Setiap kali backend dinyalakan, aplikasi otomatis:

- membuat akun admin (`ADMIN_EMAIL`) bila belum ada, dan **menyamakan password admin dengan `ADMIN_PASSWORD`**. Jadi untuk mengganti password admin, ubah `ADMIN_PASSWORD` lalu nyalakan ulang backend;
- membuat 13 akun staf dari `backend/users_seed.json` **bila akun tersebut belum ada** (akun yang dihapus akan dibuat ulang dengan password awal; jika tidak diinginkan, kosongkan isi file menjadi `[]`);
- mengisi Master Kode Cost Center dan Kode GL Account bila masih kosong.

Jadwal contoh **tidak** diisi otomatis; database baru akan kosong sampai Anda memindahkan data atau menambah jadwal.

---

## 3. Opsi A: Docker (direkomendasikan)

Cocok untuk server Linux maupun Windows/Mac (dengan Docker Desktop). Semua bagian (database, backend, tampilan web + Nginx) berjalan otomatis dengan satu perintah.

### 3.1 Pasang Docker

**Ubuntu / Debian:**

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
# keluar lalu login ulang agar grup docker aktif
docker --version
docker compose version
```

**Windows 10/11 / Windows Server:**

1. Unduh dan pasang **Docker Desktop** dari https://www.docker.com/products/docker-desktop/
2. Saat diminta, aktifkan **WSL 2**.
3. Buka **PowerShell**, cek: `docker --version` dan `docker compose version`.

### 3.2 Isi pengaturan

```bash
cd rendiklat/deploy
cp .env.example .env          # Windows PowerShell: copy .env.example .env
nano .env                     # Windows: notepad .env
```

Isi `.env`:

```env
DB_NAME=rendiklat
JWT_SECRET=<hasil perintah acak di bagian 2.2>
ADMIN_EMAIL=admin@plnupdlsemarang.com
ADMIN_PASSWORD=<password admin>
CORS_ORIGINS=*
APP_PORT=80
```

`MONGO_URL` tidak perlu diisi: otomatis memakai database di dalam Docker (`mongodb://mongo:27017`). Isi `MONGO_URL` hanya bila memakai database di luar Docker (misalnya MongoDB Atlas).

Jika port 80 sudah dipakai aplikasi lain, ganti `APP_PORT`, misalnya `APP_PORT=8080`.

### 3.3 Jalankan

```bash
cd rendiklat/deploy
docker compose up -d --build
```

Proses pertama memakan 5–15 menit (mengunduh dan membangun tampilan web). Cek status:

```bash
docker compose ps
docker compose logs -f backend      # tekan Ctrl+C untuk keluar
```

Buka di browser: `http://<IP-server>` (atau `http://<IP-server>:8080` jika `APP_PORT` diganti). Login dengan `ADMIN_EMAIL` dan `ADMIN_PASSWORD`.

Ketiga layanan otomatis menyala kembali setelah server restart.

### 3.4 Perintah sehari-hari

| Keperluan | Perintah (di folder `deploy`) |
|---|---|
| Lihat status | `docker compose ps` |
| Lihat log backend | `docker compose logs -f backend` |
| Matikan aplikasi | `docker compose down` |
| Nyalakan lagi | `docker compose up -d` |
| Restart setelah ubah `.env` | `docker compose up -d --force-recreate backend` |
| Bangun ulang setelah update kode | `docker compose up -d --build` |

> Data tersimpan di volume Docker `rendiklat_mongo_data` dan **tidak hilang** saat `docker compose down`. Jangan jalankan `docker compose down -v` karena akan menghapus database.

---

## 4. Opsi B: Ubuntu / Debian tanpa Docker

Cocok jika tim IT ingin memasang setiap bagian secara langsung. Contoh untuk Ubuntu 24.04, folder aplikasi `/opt/rendiklat`.

### 4.1 Pasang paket

```bash
sudo apt update
sudo apt install -y git nginx python3 python3-venv python3-pip curl gnupg

# Node.js 20 + Yarn (untuk membangun tampilan web)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g yarn

# MongoDB 7
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor
echo "deb [ signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt update
sudo apt install -y mongodb-org
sudo systemctl enable --now mongod
```

> Petunjuk resmi MongoDB per versi Ubuntu/Debian: https://www.mongodb.com/docs/manual/administration/install-on-linux/

### 4.2 Pasang backend

```bash
sudo git clone https://github.com/<akun-anda>/<nama-repo>.git /opt/rendiklat
cd /opt/rendiklat/backend
sudo python3 -m venv venv
sudo ./venv/bin/pip install -r ../deploy/requirements-selfhost.txt
```

Buat file `/opt/rendiklat/backend/.env`:

```env
MONGO_URL=mongodb://localhost:27017
DB_NAME=rendiklat
JWT_SECRET=<teks acak>
ADMIN_EMAIL=admin@plnupdlsemarang.com
ADMIN_PASSWORD=<password admin>
CORS_ORIGINS=*
```

Kunci file agar hanya bisa dibaca admin: `sudo chmod 600 /opt/rendiklat/backend/.env`

Buat layanan otomatis `/etc/systemd/system/rendiklat.service`:

```ini
[Unit]
Description=RENDIKLAT backend
After=network.target mongod.service

[Service]
WorkingDirectory=/opt/rendiklat/backend
ExecStart=/opt/rendiklat/backend/venv/bin/uvicorn server:app --host 127.0.0.1 --port 8001 --workers 2
Restart=always
Environment=TZ=Asia/Jakarta

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now rendiklat
sudo systemctl status rendiklat
```

### 4.3 Bangun tampilan web

```bash
cd /opt/rendiklat/frontend
printf "REACT_APP_BACKEND_URL=\nGENERATE_SOURCEMAP=false\n" | sudo tee .env
sudo yarn install --frozen-lockfile
sudo yarn build
sudo mkdir -p /var/www/rendiklat
sudo cp -r build/* /var/www/rendiklat/
```

`REACT_APP_BACKEND_URL` sengaja dikosongkan agar tampilan web memanggil API di alamat yang sama (`/api`). Isi alamat lengkap (misal `https://api.kantor.co.id`) hanya bila backend dipasang di alamat berbeda.

### 4.4 Atur Nginx

Salin `deploy/nginx.conf` ke `/etc/nginx/sites-available/rendiklat`, lalu ubah 2 baris:

```nginx
root /var/www/rendiklat;                  # sebelumnya /usr/share/nginx/html
proxy_pass http://127.0.0.1:8001;          # sebelumnya http://backend:8001
```

```bash
sudo ln -s /etc/nginx/sites-available/rendiklat /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

Buka `http://<IP-server>`.

---

## 5. Opsi C: Windows tanpa Docker

Untuk komputer/server Windows yang tidak bisa memasang Docker.

### 5.1 Pasang program

1. **MongoDB Community Server 7** (MSI): https://www.mongodb.com/try/download/community — pilih *Install MongoDB as a Service*. Pasang juga **MongoDB Database Tools** (untuk backup).
2. **Python 3.11**: https://www.python.org/downloads/ — centang *Add python.exe to PATH*.
3. **Node.js 20 LTS**: https://nodejs.org/ — lalu di PowerShell: `npm install -g yarn`
4. **Nginx for Windows**: https://nginx.org/en/download.html — ekstrak ke `C:\nginx`.
5. **NSSM** (menjalankan backend sebagai Windows Service): https://nssm.cc/download — ekstrak `nssm.exe` ke `C:\nssm`.

### 5.2 Backend

Ekstrak/clone kode ke `C:\rendiklat`, lalu di PowerShell:

```powershell
cd C:\rendiklat\backend
python -m venv venv
.\venv\Scripts\pip install -r ..\deploy\requirements-selfhost.txt
notepad .env
```

Isi `.env` seperti [bagian 4.2](#42-pasang-backend). Daftarkan sebagai layanan:

```powershell
C:\nssm\nssm.exe install RENDIKLAT "C:\rendiklat\backend\venv\Scripts\uvicorn.exe" "server:app --host 127.0.0.1 --port 8001"
C:\nssm\nssm.exe set RENDIKLAT AppDirectory "C:\rendiklat\backend"
C:\nssm\nssm.exe start RENDIKLAT
```

### 5.3 Tampilan web

```powershell
cd C:\rendiklat\frontend
Set-Content .env "REACT_APP_BACKEND_URL=`nGENERATE_SOURCEMAP=false"
yarn install --frozen-lockfile
yarn build
```

### 5.4 Nginx

Edit `C:\nginx\conf\nginx.conf`, di dalam blok `http { ... }` ganti blok `server { ... }` bawaan dengan isi `deploy\nginx.conf`, lalu ubah:

```nginx
root C:/rendiklat/frontend/build;
proxy_pass http://127.0.0.1:8001;
```

Jalankan: `cd C:\nginx; start nginx`. Agar Nginx menyala otomatis saat Windows restart, daftarkan juga dengan NSSM:
`C:\nssm\nssm.exe install NginxRendiklat C:\nginx\nginx.exe` lalu `C:\nssm\nssm.exe set NginxRendiklat AppDirectory C:\nginx`.

Izinkan port 80 di Windows Firewall:

```powershell
New-NetFirewallRule -DisplayName "RENDIKLAT HTTP" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
```

> Alternatif Nginx: **IIS** dengan modul *URL Rewrite* + *Application Request Routing* (teruskan `/api/*` ke `http://127.0.0.1:8001`, alamat lain ke `index.html`).

---

## 6. Opsi D: Server Cloud (VPS) + MongoDB Atlas

Agar bisa diakses dari luar kantor tanpa VPN, sewa VPS (mis. Biznet Gio, IDCloudHost, DigitalOcean, AWS Lightsail, Google Cloud) dengan Ubuntu 24.04, 2 vCPU / 4 GB RAM.

1. Ikuti **Opsi A (Docker)** atau **Opsi B** di VPS tersebut.
2. (Opsional) Pakai database terkelola **MongoDB Atlas** (https://www.mongodb.com/atlas) agar backup ditangani Atlas:
   - Buat cluster, buat user database, tambahkan IP VPS di *Network Access*.
   - Salin connection string `mongodb+srv://...` ke `MONGO_URL` di `.env`.
   - Pada Opsi A, layanan `mongo` di Docker tetap ikut menyala tetapi tidak dipakai; boleh dibiarkan.
3. Arahkan domain (mis. `rendiklat.plnupdlsemarang.com`) ke IP VPS lewat pengaturan DNS (record **A**).
4. Pasang HTTPS ([bagian 9](#9-https)).
5. Buka hanya port 80, 443 dan 22 di firewall:
   ```bash
   sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
   ```

---

## 7. Opsi E: Layanan Hosting Siap Pakai

Untuk tim tanpa admin server. Biaya bulanan dibayar ke penyedia masing-masing.

**Render (https://render.com)** atau **Railway (https://railway.app)**:

1. Database: buat cluster **MongoDB Atlas** (lihat bagian 6) dan salin `MONGO_URL`.
2. Backend: buat *Web Service* dari repo GitHub
   - Root directory: `backend`
   - Build command: `pip install -r ../deploy/requirements-selfhost.txt`
   - Start command: `uvicorn server:app --host 0.0.0.0 --port $PORT`
   - Isi environment variable `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, dan `CORS_ORIGINS=<alamat tampilan web>`.
3. Tampilan web: buat *Static Site* dari repo yang sama
   - Root directory: `frontend`
   - Build command: `yarn install && yarn build`, publish directory: `build`
   - Environment variable: `REACT_APP_BACKEND_URL=<alamat backend dari langkah 2, tanpa /api>`
   - Tambahkan aturan *Rewrite* `/*` → `/index.html` agar halaman seperti `/jadwal` tidak error saat di-refresh.

Alternatif: **Docker** di layanan apa pun yang mendukung Docker Compose (mis. Coolify, CapRover, Portainer) dapat langsung memakai `deploy/docker-compose.yml`.

---

## 8. Memindahkan Data dari Aplikasi Live

Lakukan sekali sebelum mulai memakai server baru. Usahakan tidak ada yang mengubah data di aplikasi live selama proses.

1. Ambil alamat database live di Emergent: **Republish → System keys / tab Database** (`MONGO_URL` dan `DB_NAME`).
2. Pasang **MongoDB Database Tools** (`mongodump`, `mongorestore`) di komputer mana pun yang terhubung internet.
3. Salin data dari live:
   ```bash
   mongodump --uri="<MONGO_URL live>" --db=<DB_NAME live> --out=./dump_live
   ```
4. Pulihkan ke server baru:

   **Opsi A (Docker)** — salin folder ke `deploy/backup`, lalu:
   ```bash
   cp -r dump_live rendiklat/deploy/backup/
   cd rendiklat/deploy
   docker compose exec mongo mongorestore --drop --nsFrom="<DB_NAME live>.*" --nsTo="rendiklat.*" /backup/dump_live
   docker compose restart backend
   ```

   **Opsi B/C/D (tanpa Docker)**:
   ```bash
   mongorestore --uri="mongodb://localhost:27017" --drop --nsFrom="<DB_NAME live>.*" --nsTo="rendiklat.*" ./dump_live
   ```

   Ganti `rendiklat` bila `DB_NAME` di server baru berbeda. `--drop` mengganti isi database server baru dengan data live.
5. Login dan cek: jumlah jadwal di Dashboard, Master Judul/Instruktur/Cost Center, Riwayat Perubahan, serta coba satu export Excel.

Semua akun staf ikut pindah beserta passwordnya. Password admin akan disamakan dengan `ADMIN_PASSWORD` di server baru.

---

## 9. HTTPS

Wajib bila aplikasi bisa diakses dari internet, agar password tidak terkirim tanpa enkripsi.

**Server dengan domain publik (Opsi B/D):**

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d rendiklat.plnupdlsemarang.com
```

Sertifikat diperpanjang otomatis.

**Opsi A (Docker) dengan domain publik**: cara termudah adalah memasang Nginx + Certbot di server (di luar Docker) sebagai pintu depan:

1. Ubah `APP_PORT=8080` di `deploy/.env`, lalu `docker compose up -d`.
2. `sudo apt install -y nginx certbot python3-certbot-nginx`
3. Buat `/etc/nginx/sites-available/rendiklat`:
   ```nginx
   server {
       listen 80;
       server_name rendiklat.plnupdlsemarang.com;
       client_max_body_size 25m;
       location / {
           proxy_pass http://127.0.0.1:8080;
           proxy_set_header Host $host;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_read_timeout 300s;
       }
   }
   ```
4. Aktifkan lalu `sudo certbot --nginx -d rendiklat.plnupdlsemarang.com`.

**Hanya jaringan kantor (intranet):** bisa memakai HTTP biasa, atau minta tim IT menerbitkan sertifikat internal.

---

## 10. Backup Otomatis

Simpan cadangan di disk/komputer lain secara berkala.

**Opsi A (Docker)** — buat `/opt/rendiklat-backup.sh`:

```bash
#!/bin/bash
cd /path/ke/rendiklat/deploy
TGL=$(date +%F)
docker compose exec -T mongo mongodump --db=rendiklat --archive --gzip > backup/rendiklat-$TGL.gz
find backup -name "rendiklat-*.gz" -mtime +30 -delete
```

**Opsi B/D (tanpa Docker)**:

```bash
#!/bin/bash
TGL=$(date +%F)
mkdir -p /var/backups/rendiklat
mongodump --db=rendiklat --archive=/var/backups/rendiklat/rendiklat-$TGL.gz --gzip
find /var/backups/rendiklat -name "rendiklat-*.gz" -mtime +30 -delete
```

Jadwalkan setiap malam pukul 23.00:

```bash
sudo chmod +x /opt/rendiklat-backup.sh
(sudo crontab -l 2>/dev/null; echo "0 23 * * * /opt/rendiklat-backup.sh") | sudo crontab -
```

**Windows**: buat file `backup.bat` berisi
`"C:\Program Files\MongoDB\Tools\100\bin\mongodump.exe" --db=rendiklat --archive=D:\backup\rendiklat-%date:~-4%%date:~3,2%%date:~0,2%.gz --gzip`
lalu jadwalkan lewat **Task Scheduler** (lokasi `mongodump.exe` bisa berbeda; sesuaikan).

**Memulihkan dari backup:**

```bash
# Docker
docker compose exec -T mongo mongorestore --drop --archive --gzip < backup/rendiklat-2026-12-01.gz
# Tanpa Docker
mongorestore --drop --archive=/var/backups/rendiklat/rendiklat-2026-12-01.gz --gzip
```

---

## 11. Memperbarui Aplikasi

Jika ada perubahan kode baru di GitHub:

1. Backup database dulu ([bagian 10](#10-backup-otomatis)).
2. Ambil kode terbaru: `cd rendiklat && git pull`
3. Terapkan:
   - **Opsi A**: `cd deploy && docker compose up -d --build`
   - **Opsi B**:
     ```bash
     cd /opt/rendiklat/backend && sudo ./venv/bin/pip install -r ../deploy/requirements-selfhost.txt
     sudo systemctl restart rendiklat
     cd ../frontend && sudo yarn install --frozen-lockfile && sudo yarn build
     sudo cp -r build/* /var/www/rendiklat/
     ```
   - **Opsi C**: ulangi langkah 5.3, lalu `C:\nssm\nssm.exe restart RENDIKLAT`.
4. Minta pengguna menekan **Ctrl+F5** sekali agar browser memuat tampilan terbaru.

> Jika ada library Python baru di `backend/server.py` (muncul error `ModuleNotFoundError` di log), tambahkan namanya ke `deploy/requirements-selfhost.txt` lalu ulangi langkah 3.

---

## 12. Keamanan

- Ganti `JWT_SECRET` dengan teks acak baru (jangan memakai contoh).
- Gunakan password admin yang kuat; ganti lewat `ADMIN_PASSWORD` lalu restart backend.
- Jangan membuka port MongoDB (27017) dan backend (8001) ke internet. Pada Opsi A keduanya memang tidak dibuka keluar; pada Opsi B/C keduanya hanya mendengar di `127.0.0.1`.
- Jangan simpan file `.env` di GitHub.
- Pakai HTTPS bila diakses dari internet.
- Simpan backup di lokasi lain (NAS / cloud storage kantor) dan coba pulihkan secara berkala.
- Setelah data dipindahkan, minta staf mengganti password akunnya bila password awal pernah dibagikan.

---

## 13. Mengatasi Masalah

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| Halaman tidak terbuka | Nginx/frontend mati, port tertutup firewall | `docker compose ps` / `sudo systemctl status nginx`; buka port 80 di firewall |
| Halaman terbuka tapi login gagal "Network Error" | Backend mati | `docker compose logs backend` / `sudo journalctl -u rendiklat -n 100` |
| Login admin ditolak | `ADMIN_PASSWORD` berbeda dengan yang diketik | Cek `.env`, lalu restart backend (password admin disamakan otomatis) |
| Backend berhenti dengan `KeyError: 'MONGO_URL'` (atau `DB_NAME`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) | Pengaturan belum diisi | Lengkapi `.env` ([bagian 2.2](#22-siapkan-pengaturan-environment-variable)) |
| Backend error `ServerSelectionTimeoutError` | MongoDB mati / alamat salah | `sudo systemctl status mongod`; cek `MONGO_URL` |
| Refresh di halaman `/jadwal` menampilkan 404 | Aturan Nginx `try_files ... /index.html` belum dipasang | Pakai `deploy/nginx.conf` |
| Import / export Excel gagal untuk file besar | Batas ukuran upload / waktu tunggu | `client_max_body_size 25m;` dan `proxy_read_timeout 300s;` di Nginx |
| Tampilan masih versi lama setelah update | Cache browser | Ctrl+F5 |
| Tampilan memanggil alamat preview Emergent | File `frontend/.env` lama ikut ter-build | Pastikan `REACT_APP_BACKEND_URL=` kosong (Opsi B/C), lalu build ulang |
| `docker compose` tidak dikenal | Docker versi lama | Pasang ulang Docker terbaru (bagian 3.1) |

Cek cepat backend hidup (dari server):

```bash
curl -i http://127.0.0.1:8001/api/auth/me      # Opsi B/C, hasil 401/403 berarti backend hidup
curl -i http://localhost/api/auth/me           # lewat Nginx
```
