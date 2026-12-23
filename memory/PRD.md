# PRD — RENDIKLAT (Pengelolaan Jadwal Pembelajaran PLN UPDL Semarang)

## Problem Statement
Aplikasi pengelolaan jadwal pembelajaran/diklat dengan fitur ala spreadsheet: CRUD jadwal, penambahan hingga 10 instruktur per judul pembelajaran (masing-masing dengan jam mengajar), kalender, rekap, master data, dan pemrosesan honor per instruktur.

## Stack
- Frontend: React, Tailwind, Shadcn UI. Auth: JWT (localStorage `rd_token`).
- Backend: FastAPI, Motor (MongoDB), openpyxl (Excel import/export).
- DB: MongoDB (`PyObjectId` pattern). (2026-12-15) Auto-seed 38 jadwal contoh saat startup DIHAPUS — sebelumnya jadwal contoh muncul lagi setiap publish bila tabel jadwal kosong.

## Credentials
- Admin: admin@plnupdlsemarang.com / Admin@2026 (see /app/memory/test_credentials.md)

## Core Features (Implemented)
- CRUD Jadwal Pembelajaran + bulk delete + Excel import/template.
- Kalender (mingguan/bulanan).
- Master Data: Judul, Instruktur (+No KTP/bank/rekening/npwp), Ruang Kelas — CRUD, Excel import/template/clear.
- Dashboard stats + Notifikasi Honor.
- Rekap Periode + Export Excel.
- Proses Pembayaran Honor PER INSTRUKTUR: Kode Transaksi + Status Pembayaran (Dibayar Penuh/Sebagian/Tidak Dibayar/Ditunda) + **Nilai Bruto (Rp)** per instruktur. Honor history logging.

## Feature — 2026-10-03 (periode mengajar ganda)
- **Instruktur dgn banyak periode mengajar**: tiap instruktur kini punya daftar `periode: [{tgl_mulai, tgl_selesai}]`. Nama/jam tampil sekali di atas, periode bisa ditambah banyak (untuk kasus mengajar >1 kali diselingi instruktur lain). Backend: model `PeriodeMengajar` + `Instruktur.periode`; `derive_instruktur_periode` menyinkronkan tgl_mulai/selesai (min/max) utk kompatibilitas; `validate_instructors` & `check_instruktur_conflicts` kini iterasi tiap periode. Form: per instruktur ada "Tambah Periode" (data-testid add-periode-{i}, instructor-tgl-mulai-{i}-{k}). InstrukturTimeline menampilkan beberapa bar per instruktur. Diverifikasi via curl.

## Fix/Update — 2026-10-03
- **Batas jumlah instruktur dihapus**: sebelumnya maksimal 10 instruktur per pembelajaran (backend `validate_instructors` + frontend form guard/label/disabled). Sekarang jumlah instruktur bebas (2,3,...,N) termasuk banyak instruktur di hari yang sama dalam satu pembelajaran. Diverifikasi via curl (13 instruktur same-day tersimpan).
- **Fix halaman Jadwal blank**: `DoorOpen` belum diimpor di Jadwal.jsx → ReferenceError. Ditambahkan ke import lucide-react. Diverifikasi testing agent iteration_10 (frontend 100%).

## Features updated — 2026-10-01 (batch 5)
- **Input Ruang jadi dropdown + tanggal langsung**: field "Ruang" tunggal dihapus dari form; input ruang kini via bagian "Ruang & Tanggal Penggunaan" (dropdown ruang + Mulai/Selesai Pakai, bisa banyak baris). Mendukung Blended Learning (mis. ONLINE ZOOM untuk teori, lalu ruang kelas untuk praktik). `ruang` utama otomatis diturunkan dari entri pertama (untuk Kalender/Rekap/Dashboard). EMPTY.ruang="", add default ruang=RUANG_OPTIONS[0].
- Diverifikasi via curl (ruang utama terderivasi benar + segmen tersimpan). Compile OK.

## Features added — 2026-10-01 (batch 4)
- **Kalender per-ruangan (mingguan)**: WeekView memakai segmen ruang (`expandRoomSegments`) sehingga jadwal muncul di baris ruang sesuai `ruang_jadwal` per tanggal (bukan hanya ruang utama).
- **Deteksi bentrok ruangan** (`detectRoomConflicts`): banner merah di Kalender (`room-conflict-banner`) + highlight sel bentrok (ruangan sama, tanggal tumpang tindih, jadwal berbeda).
- **Timeline Ruangan** (`RuangTimeline`): bar penggunaan ruangan di popover detail halaman Jadwal (trigger kolom Ruang `view-ruang-{id}` & tombol instruktur) dan dialog detail Kalender.
- **Rincian ruangan di Rekap Periode**: kolom Ruang menampilkan ruang utama + daftar `ruang_jadwal` (ruang: tgl–tgl); backend `_rekap_data` menambah field `ruang_jadwal`.
- Diuji: iteration_9.json frontend 100% pass; backend via curl.

## Features added — 2026-10-01 (batch 3)
- **Jadwal Penggunaan Ruangan (multi-ruang per periode)**: field `ruang` (ruang utama) dipertahankan; ditambah list `ruang_jadwal: [{ruang, tgl_mulai, tgl_selesai}]` di form Jadwal (opsional) sehingga bisa memakai ruangan berbeda pada tanggal berbeda dalam satu periode. Tanggal wajib dalam rentang periode pembelajaran (validasi frontend + backend `validate_ruang_jadwal`). Kalender tetap mengelompokkan per ruang utama. Daftar penggunaan ruangan ditampilkan di popover detail (Jadwal) & dialog detail (Kalender).
- Diuji: backend via curl (out-of-range 400 / valid 2 booking tersimpan). Frontend compile OK (pola sama dgn section instruktur yang sudah lolos uji).

## Features added — 2026-10-01 (batch 2)
- **Validasi rentang tanggal mengajar**: periode mengajar tiap instruktur wajib dalam rentang periode pembelajaran & mulai<=selesai (frontend toast + backend `validate_instructors(instr, tgl_mulai, tgl_selesai)`).
- **Deteksi tumpang tindih (overlap)**: `detectOverlaps()` — banner peringatan amber di form (non-blok) & teks merah di timeline.
- **Timeline mengajar visual**: komponen `InstrukturTimeline` (bar/Gantt per instruktur, overlap diberi outline merah). Muncul di popover detail instruktur (halaman Jadwal) & dialog detail Kalender (event bisa diklik).
- **Rekap Pembayaran Honor**: kolom baru "Periode Mengajar" di tabel + export Excel (dari `tgl_mulai_mengajar/tgl_selesai_mengajar` pembayaran).
- Diuji: iteration_8.json frontend 100% pass; backend via curl (validasi rentang tolak 400 / terima valid).

## Validation — 2026-10-06 (urutan sesi BL)
- **Metode BL**: Sesi Praktik (ICT · offline) tidak boleh dimulai sebelum Sesi Teori (DL · online) selesai (diblokir saat simpan). Juga validasi tgl mulai ≤ selesai pada tiap sesi. Memastikan urutan online→offline konsisten.
- Diuji: screenshot (praktik 10 Des vs teori selesai 13 Des → simpan diblokir dengan pesan jelas).

## Features updated — 2026-10-06 (susunan periode tanggal per metode)
- **Form Tambah/Edit**: field tanggal periode menyesuaikan metode. SL/DL/HL/ICT → hanya 1 baris Tanggal Mulai/Selesai. BL → baris utama disembunyikan, diganti blok "Periode Pembelajaran (Blended Learning)" dengan 2 baris: Sesi Teori (DL·online) & Sesi Praktik (ICT·offline). Tgl mulai/selesai jadwal diturunkan otomatis saat submit (BL: teori.mulai → praktik.selesai); validasi periode instruktur & ruangan memakai rentang efektif tsb.
- Diuji: screenshot (DL 1 baris tanpa blok BL; BL baris utama hilang + 2 sesi) + curl (BL tgl otomatis 01→12 Des, mess 20).

## Features added — 2026-10-06 (detail sesi BL di dialog kalender)
- **Dialog detail kalender** menampilkan blok "Sesi Blended Learning" (hanya untuk metode BL): rentang Sesi Teori (DL · online) & Sesi Praktik (ICT · offline), atau "belum diisi" bila kosong.
- Diuji: screenshot (diklat BL "PENGENDALIAN..." → Teori 05–13 Okt, Praktik 19–22 Okt).

## Features added — 2026-10-06 (penanda sesi BL di daftar Jadwal)
- **Badge "⚠ Sesi?"** (amber) di kolom Metode daftar Jadwal untuk diklat BL yang belum mengisi tanggal Sesi Teori/Praktik. Dapat diklik untuk langsung membuka Edit. BL yang sesinya sudah lengkap tidak menampilkan badge.
- Diuji: screenshot (BL tanpa sesi → badge tampil & bisa diklik; BL lengkap → tanpa badge).

## Data update — 2026-10-06 (lengkapi sesi BL)
- Diklat BL "PENGENDALIAN OPERASI SISTEM REAL TIME" diisi sesinya: Teori (DL) 05–13 Okt 2026, Praktik (ICT) 19–22 Okt 2026. Kalender kini menampilkan badge mess (18) hanya pada 19–22 Okt (praktik), bukan pada periode teori. Terverifikasi via screenshot.

## Fix — 2026-10-06 (mess BL hanya pada sesi praktik, bukan sesi online)
- **Perbaikan**: badge mess di kalender sebelumnya muncul di SEMUA tanggal diklat BL (termasuk periode teori/online DL). Kini helper `messOnDate(r, date)` menampilkan mess BL HANYA pada rentang tanggal sesi praktik (ICT offline); ICT/HL tetap sepanjang jadwal; SL/DL/IHT = 0. Untuk BL yang belum mengisi tanggal sesi praktik, mess tidak ditampilkan (0) sampai tanggal praktik diisi.
- Diterapkan di tampilan Bulanan & Mingguan. Diuji: data "PENGENDALIAN OPERASI SISTEM REAL TIME" (BL, sesi praktik kosong) → 0 badge mess di Oktober (sebelumnya tampil di semua tanggal).

## Features added — 2026-10-06 (ekspor Rekap Mess ke Excel)
- **Export Rekap Mess**: tombol "Export Excel" di chart mess Dashboard mengunduh `GET /api/rekap/mess/export` — 2 sheet: "Ringkasan per Bulan" (Bulan, Jumlah Diklat, Total Peserta Menginap + baris Total) & "Detail Diklat Offline" (No, Bulan, Kode, Judul, Metode, Mulai/Selesai Offline, Peserta Menginap). Hanya diklat ber-mess (ICT/BL/HL); BL pakai tanggal sesi praktik.
- Diuji: curl (HTTP 200, 2 sheet, Okt 18 / Nov 8 / Total 26) + screenshot tombol.

## Features added — 2026-10-06 (total mess per bulan di Dashboard)
- **Dashboard**: kartu statistik "Peserta Menginap" (total mess semua diklat) + chart batang "Peserta Menginap (Mess) per Bulan". Backend `dashboard_stats` menambah `total_mess` & `mess_by_month` (mess diatribusikan ke bulan mulai sesi offline: BL→sesi praktik, lainnya→tgl_mulai; dihitung via `compute_peserta`).
- Diuji: curl (total_mess + mess_by_month benar) + screenshot (kartu "PESERTA MENGINAP 26 org" & chart tampil).

## Features added — 2026-10-06 (BL sesi, HL peserta online/offline, mess di kalender)
- **Metode BL**: form menampilkan blok "Sesi Blended Learning" dengan 2 rentang tanggal — Sesi Teori (DL · online) & Sesi Praktik (ICT · offline) — di samping Tanggal Mulai/Selesai utama. Field `sesi_teori`/`sesi_praktik` (model `SesiBL`). Wajib diisi saat metode BL.
- **Metode HL**: field "Rencana Peserta" diganti 2 input — Peserta Online (DL) & Peserta Offline (ICT); rencana_peserta = jumlah keduanya (otomatis, divalidasi backend). Realisasi tetap tunggal.
- **Logika mess (menginap)**: `compute_peserta` backend → SL/DL/IHT = 0; ICT = seluruh peserta; BL = seluruh peserta (sesi praktik ICT); HL = peserta offline. Diekspos sebagai `peserta_online_calc`/`peserta_offline_calc`/`peserta_mess` (ditambahkan ke model `Training`).
- **Kalender**: badge mess (ikon BedDouble + jumlah) di tiap event Bulanan; baris "On X · Off Y + mess" di Mingguan; dialog detail menampilkan Online/Offline & Mess (menginap).
- Diuji: curl (HL 15+5→rencana20/mess5; BL rencana20/mess20 + sesi tersimpan; DL mess0) + screenshot (form BL/HL, badge & dialog kalender).

## Features added — 2026-10-06 (kecualikan ONLINE ZOOM dari deteksi bentrok)
- **ONLINE ZOOM dikecualikan dari deteksi bentrok ruangan** (akun zoom banyak, tidak akan bentrok). Helper `isSharedRoom` (regex /zoom/i) di roomUtils.js; diterapkan di `detectRoomConflicts` (banner Kalender), highlight sel tampilan Mingguan, dan peringatan di form Jadwal. Ruang non-zoom tetap divalidasi.
- Diuji: screenshot (ONLINE ZOOM tanpa peringatan; LAB SCADA tetap memunculkan peringatan).

## Features added — 2026-10-06 (ekspor beban instruktur ke Excel)
- **Tombol "Export"** di panel Beban Instruktur mengunduh tabel beban mengajar semua instruktur (bulan ditampilkan) ke Excel. Backend `GET /api/kalender/beban-instruktur/export?year&month` (openpyxl): judul bulan + tabel (No, Instruktur, Jumlah Diklat, Total JP, urut JP) + baris Total.
- Diuji: curl (HTTP 200; 11 instruktur, Total 11 diklat/165 JP sesuai layar) + screenshot tombol.

## Features added — 2026-10-06 (tabel beban semua instruktur)
- **Tombol "Beban Instruktur"** di Kalender membuka tabel ringkasan beban mengajar SEMUA instruktur untuk bulan yang ditampilkan: kolom No, Instruktur, Jumlah Diklat, Total JP (urut JP tertinggi), plus baris Total. Dihitung client-side (`bebanAll` useMemo) dari diklat yang beririsan dengan bulan cursor; independen dari filter instruktur.
- Diuji: screenshot (11 instruktur terurut, Total 11 diklat / 165 JP). Tanpa overflow.

## Features added — 2026-10-06 (ringkasan beban mengajar instruktur)
- **Panel Beban Mengajar** di Kalender: muncul saat filter Instruktur aktif. Menampilkan total JP & jumlah diklat instruktur tsb untuk bulan yang sedang ditampilkan, plus daftar nama diklat beserta JP-nya. Dihitung client-side (`insSummary` useMemo) dari diklat yang beririsan dengan bulan cursor.
- Diuji: screenshot (pilih instruktur → panel "Beban Mengajar" tampil dengan total JP, jumlah diklat, daftar diklat). Tanpa overflow.

## Features added — 2026-10-06 (ekspor kalender ke Excel)
- **Export Kalender ke Excel**: tombol "Export Excel" di halaman Kalender mengunduh daftar jadwal bulan yang sedang ditampilkan, mengikuti filter Instruktur & Ruangan aktif. Backend `GET /api/kalender/export?year&month&room&instruktur` (openpyxl) — judul bulan + konteks filter + tabel (No, Tgl Mulai/Selesai, Kode, Judul, Jenis, Metode, Ruang, Instruktur, JP, Status efektif). Saat filter instruktur aktif, tanggal memakai rentang periode mengajar instruktur tsb.
- Diuji: curl (HTTP 200, isi sesuai filter ALL & per-instruktur) + screenshot tombol.

## Features added — 2026-10-06 (filter kalender per instruktur)
- **Filter per Instruktur di Kalender**: dropdown "Semua Instruktur" + daftar nama instruktur (dari data). Dapat dikombinasikan dengan filter Ruangan (AND). Pada tampilan Bulanan, diklat hanya muncul pada tanggal periode mengajar instruktur terpilih (berbasis `instruktur.periode`), bukan seluruh rentang diklat; tampilan Mingguan menyaring diklat yang diampu instruktur tersebut. Helper `eventOnDate` di Kalender.jsx.
- Diuji: screenshot (pilih instruktur → hanya diklat & tanggal mengajar beliau yang tampil). Tanpa overflow.

## Features added — 2026-10-06 (kalender per-ruangan & peringatan bentrok ruangan)
- **Filter per Ruangan di Kalender**: dropdown "Semua Ruang" + daftar ruangan (dari data). Menyaring tampilan Bulanan (berbasis segmen `ruang_jadwal`) & Mingguan, serta banner bentrok ikut terfilter per ruangan.
- **Peringatan bentrok ruangan di form Jadwal**: saat admin mengisi ruang+tanggal yang beririsan dengan diklat lain di ruang yang sama, muncul peringatan amber (non-blocking) di bagian "Ruang & Tanggal Penggunaan". Form memuat `/trainings` untuk perbandingan; mengecualikan diklat yang sedang diedit. (Banner bentrok lintas-diklat di Kalender sudah ada sebelumnya via `detectRoomConflicts`.)
- Diuji: screenshot (filter kalender memfilter event; peringatan bentrok muncul saat LAB SCADA beririsan). Tidak ada overflow layout.

## Features added — 2026-10-06 (alur status pembelajaran otomatis)
- **Status dihapus dari form Tambah & template import**: jadwal baru otomatis berstatus "Draft". Kolom "Status Pembelajaran" dihapus dari template Excel; import selalu set "Draft".
- **Transisi status berbasis waktu (derived)**: backend `effective_status(doc)` menghitung status tampilan dari baseline tersimpan + tanggal: Draft → tetap Draft; baseline terjadwal → "Terjadwal" (sebelum mulai) → "Berlangsung" (dalam periode) → "Selesai" (lewat periode). Diterapkan di `serialize()`, filter list, stats, `is_overdue`, dan rekap. Waktu acuan WIB (UTC+7).
- **Draft → Terjadwal manual**: badge status di tabel Jadwal kini dapat diklik → membuka dialog Edit; form Edit hanya menyediakan pilihan "Draft" / "Terjadwal" (status otomatis tidak bisa dipilih manual) + keterangan. Admin memilih "Terjadwal" dan mengatur penggunaan ruangan.
- Diuji: curl (Draft/Terjadwal/Berlangsung/Selesai sesuai tanggal), template headers tanpa status, screenshot (form Tambah tanpa status, badge klik→Edit, Edit 2 opsi).

## Features added — 2026-10-05 (sorting kolom Jadwal)
- **Sorting per kolom di tabel Jadwal Pembelajaran**: klik judul kolom untuk mengurutkan (toggle asc/desc, indikator panah). Kolom yang bisa diurut: Kode, Nama Judul, Jenis, Metode, Mulai, Selesai, Ruang, Instruktur (jumlah), Status (urutan Draft→Selesai), Honor (urutan Belum→Selesai). Kolom tanggal gabungan dipisah menjadi "Mulai" & "Selesai". Sorting client-side (`useMemo` di Jadwal.jsx), tidak memengaruhi filter/pencarian server. Diuji via screenshot.

## Features added — 2026-10-05 (validasi & ringkasan)
- **Deteksi bentrok internal antar periode**: peringatan amber pada form Jadwal bila periode milik instruktur yang sama saling tumpang tindih (non-blocking). Helper `periodeOverlap` di TrainingFormDialog.
- **Validasi JP vs Hari (maks 8 JP/hari)**: tiap periode menampilkan "jumlah hari · maks (hari×8) JP"; bila JP melebihi, info berubah amber + ikon peringatan + border input amber. Non-blocking. Helper `periodeDays` / `periodeJpExceeds`.
- **Kartu Total JP di Rekap Pembayaran Honor**: `_rekap_honor_data` kini mengembalikan `total_jp`; ditambah SummaryCard "Total JP Terproses" (grid jadi 3 kolom), label kartu instruktur → "Baris Pembayaran".
- Diuji: backend curl (field `total_jp` ada); frontend screenshot (peringatan bentrok + info hari/JP di form, kartu Total JP di Rekap).

## Features added — 2026-10-05 (JP per periode + honor per periode)
- **Durasi (JP) per periode mengajar**: tiap periode pada baris instruktur (form Tambah/Edit Jadwal) kini punya input JP sendiri. Total JP instruktur (badge atas) dihitung otomatis = jumlah JP semua periode (read-only). Model `PeriodeMengajar` + `jp`; `derive_instruktur_periode` set `jam_mengajar = sum(periode.jp)`.
- **Proses Pembayaran Honor per-PERIODE**: dialog honor kini menampilkan tiap periode mengajar instruktur dengan checkbox, rentang tanggal, badge JP, dan field Kode Transaksi/Status/Nilai Bruto per periode. Status honor (Belum/Diproses Sebagian/Selesai) dihitung dari jumlah PERIODE yang diproses vs total periode. Model `PeriodePembayaran`; `InstrukturPembayaran.periode[]` (field agregat lama tetap disimpan utk kompat & dipakai badge).
- **Rekap Pembayaran Honor**: satu baris per periode terproses (Durasi JP = JP periode, Periode Mengajar = tanggal periode). Fallback legacy (tanpa `periode`) tetap didukung. Timeline instruktur kini menampilkan JP pada tiap bar.
- Diuji: backend via curl (jam_mengajar auto-sum, proses sebagian→"Diproses Sebagian", proses penuh→"Selesai", rekap 1 baris/periode). Frontend via screenshot (form JP per periode + dialog honor per periode).

## Features added — 2026-10-01 (lanjutan)
- **Periode mengajar per instruktur di form Jadwal**: setiap baris instruktur pada Tambah/Edit Jadwal kini punya input "Mulai Mengajar" & "Selesai Mengajar" (membantu bila instruktur banyak & jadwalnya tidak berurutan/diselingi). Model `Instruktur` + `tgl_mulai_mengajar`, `tgl_selesai_mengajar`. Dialog honor otomatis mengisi tanggal dari periode mengajar instruktur tsb.

## Features added — 2026-10-01
- **Honor status 3 tingkat + proses per-instruktur**: status honor kini `Belum Diproses` / `Diproses Sebagian` / `Selesai`, dihitung otomatis dari jumlah instruktur yang diproses. Dialog honor jadi per-instruktur (checkbox "Sudah diproses") dengan field wajib: Kode Transaksi, Status Bayar, Nilai Bruto, **Tanggal Mulai & Selesai Mengajar**. Badge 3 warna (merah/amber/hijau), semua bisa diklik untuk kelola/lanjutkan.
- **Riwayat pembayaran per instruktur**: koleksi `honor_instruktur_history`; endpoint `GET /api/trainings/{tid}/instruktur-history?nama=`; ikon riwayat (History) di tiap baris instruktur dalam dialog honor.
- Rekap Pembayaran Honor kini menyertakan instruktur terproses dari jadwal `Diproses Sebagian` (hanya baris `diproses=true`).
- Model `InstrukturPembayaran` + ditambah: `diproses`, `tgl_mulai_mengajar`, `tgl_selesai_mengajar`. Cleanup honor history pada delete/bulk-delete.
- Diuji: iteration_7.json frontend 100% pass; backend via curl (partial/complete/validasi/riwayat/rekap).

## Features added — 2026-09-30 (lanjutan)
- **Edit honor "Selesai"**: badge Selesai dapat diklik → Detail → tombol "Ubah Honor" membuka dialog pembayaran terisi otomatis untuk koreksi (tersimpan + tercatat di riwayat).
- **Template import jadwal + Status Pembelajaran**: kolom "Status Pembelajaran" ditambahkan (Draft/Terjadwal/Berlangsung/Selesai, default Terjadwal).
- **Rencana & Realisasi Peserta**: field `jumlah_peserta` di-rename menjadi `rencana_peserta`; ditambah field baru `realisasi_peserta`. Template import jadwal kini punya kolom "Rencana Peserta". Tabel Jadwal & Rekap menampilkan kolom Rencana + Realisasi; export rekap & rekap API disesuaikan (total_realisasi). Migrasi DB 38 data lama + seed_data.json diperbarui.

## Features added — 2026-09-30
- **Nilai Bruto Honor per instruktur** pada dialog Proses Pembayaran Honor (field `nilai_bruto`, tampilan format ribuan titik). Ditampilkan juga di dialog Detail Honor.
- **Halaman baru "Rekap Pembayaran Honor"** (`/rekap-honor`, nav `nav-rekap-honor`): tabel rekapitulasi semua instruktur dari jadwal yang honornya sudah diproses. Kolom: Kode, Judul Pembelajaran, Periode Pembelajaran, Nama Instruktur, Durasi Mengajar (JP), Jumlah Honor (Rp), Kode Transaksi, Tanggal Honor Diproses, Status Pembayaran. Ada filter (periode, nama instruktur, status) + summary card + Export Excel.

## Key API
- POST /api/trainings/{tid}/honor/process (body: pic_pembuat_honor, pembayaran[]{nama,kode_transaksi,status_bayar,nilai_bruto})
- GET /api/rekap/pembayaran-honor?start&end&nama&status -> {items[], total_instruktur, total_bruto}
- GET /api/rekap/pembayaran-honor/export -> .xlsx

## Key Schema
- trainings.honor_pembayaran: [{nama, kode_transaksi, status_bayar, nilai_bruto}]
- trainings.instruktur: [{nama, nip, no_hp, jam_mengajar}]

## Testing
- iteration_6.json: frontend 100% pass (kedua fitur baru E2E OK). Backend diverifikasi via curl.

## 2026-10-06 — Mess ICT berbasis Realisasi & Total Mess Harian
- Mess metode ICT memakai Realisasi Peserta bila > 0, jika tidak memakai Rencana (compute_peserta). Berlaku di Kalender, grafik Dashboard, Rekap Mess export. HL/BL tetap memakai rencana.
- Field baru `mess_sumber` (Realisasi/Rencana) ditampilkan di detail Kalender untuk ICT.
- Badge total mess per hari di sel Bulanan & header Mingguan (ikut filter Ruang/Instruktur).
- Export Excel Kalender: kolom Mess & Sumber Mess + sheet "Mess Harian" (ikut filter).
- Diverifikasi via curl + screenshot (desktop & mobile); data TEST_ dihapus.

## 2026-10-06 — Ruangan dari Master & Mess H-1/H+1
- Pilihan ruangan di form jadwal hanya dari Master Ruang Kelas + ONLINE ZOOM (selalu tersedia, untuk DL, tanpa mess). Ruangan lama yang tidak ada di master dikosongkan saat form dibuka (wajib dipilih ulang). Pesan peringatan kalau master kosong.
- Periode mess = H-1 s/d H+1 dari periode offline (BL: Sesi Praktik). Berlaku di total mess harian Kalender (Bulanan/Mingguan) & sheet "Mess Harian" export. Dashboard/Rekap Mess tetap jumlah peserta per bulan.
- Detail Kalender menampilkan "Periode mess (H-1 s/d H+1)".
- Tombol "Kosongkan Ruang Jadwal" sempat ditambahkan lalu DIHAPUS atas permintaan user (frontend & endpoint).
- Dropdown ruangan di form jadwal diganti Combobox yang bisa dicari & di-scroll (sebelumnya Select terpotong dan tidak bisa di-scroll di dalam dialog).
- Export Excel Rekap Periode (sheet "Daftar Kelas"): kolom baru "Instruktur" berisi nama semua instruktur per judul, dipisah koma, tanpa periode mengajar.
- Status bayar honor baru "Tidak Diproses" (untuk kegiatan pinjam/sewa tempat): Kode Transaksi & Nilai Bruto otomatis nonaktif dan dikosongkan; backend tidak mewajibkan kode, nilai disimpan 0; periode tetap dihitung diproses sehingga honor judul bisa "Selesai" dan tidak muncul tenggat.

## 2026-10-06 — NIP Instruktur
- NIP tampil di samping nama instruktur: daftar Jadwal (sudah ada), detail Kalender (daftar instruktur + NIP), tabel Beban Mengajar (kolom NIP), form Pembayaran Honor, Rekap Pembayaran Honor.
- Export Excel: Rekap Periode & Kalender (kolom "NIP Instruktur" di kanan kolom Instruktur, urutan sama, dipisah koma), Beban Mengajar & Rekap Pembayaran Honor (kolom "NIP").
- Beban Mengajar dikelompokkan per (nama, NIP). Pembayaran honor kini disimpan per (nama, NIP) sehingga 2 instruktur bernama sama tidak tertukar (fallback ke nama untuk data lama tanpa NIP).
- Filter Instruktur di Kalender menampilkan NIP di samping nama; nilai filter = nama+NIP sehingga instruktur bernama sama tersaring terpisah (kalender, ringkasan beban, export Excel via param `nip`).
- Realisasi peserta BL/HL dipecah: field `realisasi_online` (BL: Sesi Teori DL / HL: Online DL) & `realisasi_offline` (BL: Sesi Praktik ICT / HL: Offline ICT). Total realisasi: BL = max(teori, praktik), HL = online + offline (data lama tanpa rincian tetap memakai realisasi_peserta). Mess BL/HL = realisasi_offline bila > 0, jika tidak memakai rencana; periode H-1 s/d H+1 (BL: Sesi Praktik). Export Rekap Periode + 2 kolom rincian.
- Form judul pembelajaran: bagian "Administrasi & Tautan" (link_wag, link_zoom [hanya DL/BL/HL], no_surat_pemanggilan, korespondensi_bantuan_instruktur [teks bebas], no_surat_bantuan_instruktur). Link otomatis diberi https:// bila belum ada. Daftar Jadwal: kolom "Tautan" berisi tombol WAG & Zoom (buka tab baru; abu-abu bila kosong) + tombol salin link (toast "Link ... disalin"). Kolom "Srt Panggil" & "Srt Bantuan": badge Sudah (hijau, nomor terisi) / Belum (merah); klik → popover nomor surat (Srt Bantuan juga menampilkan korespondensi). Filter "Surat" di Jadwal: Semua / Ada Surat Belum / Srt Panggil Belum / Srt Bantuan Belum (client-side, ikut jumlah & pilih semua).
- Pengingat surat: GET /api/notifications/surat (jadwal mulai hari ini s/d +7 hari, WIB, yang No. Surat Pemanggilan/Bantuan kosong). Bagian "Surat Belum · mulai ≤ 7 hari" di atas daftar honor pada lonceng notifikasi (label H-n, badge surat yang belum); angka lonceng = honor + surat. Refresh tiap 30 detik.
- PINJAM-SEWA: field No. Surat Pemanggilan, Korespondensi & No. Surat Bantuan Instruktur nonaktif di form (+ info), dikosongkan saat simpan (frontend & backend). Daftar Jadwal tampil "N/A" abu-abu; dikecualikan dari filter Surat Belum & pengingat surat.
- Data Penyewa (khusus PINJAM-SEWA): nama_penyewa, instansi_penyewa, kontak_penyewa di form (bagian "Data Penyewa"), tampil di bawah judul pada daftar Jadwal, dan 3 kolom baru di export Rekap Periode. Dikosongkan otomatis bila jenis bukan PINJAM-SEWA.
- PINJAM-SEWA: bagian Instruktur di form dinonaktifkan (diganti keterangan "tanggung jawab pihak penyewa"); instruktur dikosongkan saat simpan di frontend & backend (sebelum validasi/konflik instruktur).
- Kelas Gabungan: checkbox oranye di kanan atas form (`kelas_gabungan`, default false). Saat dicentang: bagian Instruktur nonaktif (pengajar mengikuti kelas utama) & instruktur dikosongkan (frontend & backend); cek bentrok ruangan dilepas dua arah (form, Kalender ruang mingguan, detectRoomConflicts). Badge "Kelas Gabungan" di daftar Jadwal.
- Pilih Kelas Utama (`kelas_utama_id`): saat Kelas Gabungan dicentang muncul pemilih kelas utama (bukan gabungan/PINJAM-SEWA/diri sendiri). Memilih kelas utama menyalin ruang & tanggal ruang, dan menampilkan daftar instruktur kelas utama (nama, NIP, JP) read-only. Tooltip badge di Jadwal: "Gabung dengan: [kelas utama]".
- Honor Kelas Gabungan mengikuti kelas utama: honor_status disalin saat simpan (honor_from_main) & disinkronkan ke semua kelas gabungan setiap kali honor kelas utama diproses/diubah/disimpan (sync_gabungan_honor). Klik badge honor kelas gabungan → info "mengikuti kelas utama" (tidak membuka dialog). Kelas gabungan dikecualikan dari notifikasi honor.
- Tombol salin Kode Transaksi di dialog Pembayaran Per Instruktur.
- Judul kolom Jadwal diganti: "Srt Panggil" → "Srt Peserta", "Srt Bantuan" → "Srt Instruktur" (label filter "Srt Peserta Belum"/"Srt Instruktur Belum" & label pengingat di lonceng juga sudah disamakan).
- Status surat 3 kondisi: Belum (merah) / Diproses (kuning, approval manajemen; field `status_surat_peserta`, `status_surat_instruktur`) / Sudah (hijau, nomor terisi). Klik status di Jadwal → popover ubah status (Belum / Diproses / Sudah + input nomor) via PATCH /api/trainings/{tid}/surat. Filter Surat + opsi "Ada Surat Diproses"; pengingat lonceng menampilkan "… Belum" (merah) / "… Diproses" (kuning).
- Template Import Jadwal baru (5 kolom: Kode, Judul, Tanggal Mulai, Tanggal Selesai, Rencana Peserta; kolom tanggal bertipe date DD/MM/YYYY + sheet "Petunjuk"). Import: baca sel tanggal Excel, serial number, teks DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, "2 Februari 2026"; baris tidak valid (tanggal tak terbaca, selesai < mulai, peserta bukan angka, judul kosong) dilewati & dilaporkan per baris. Hasil import berstatus Draft, metode/jenis/ruang/instruktur/JP kosong untuk diisi via Edit.
- Checkbox "Peserta Menginap Di Luar UPDL" (`menginap_luar`, `lokasi_menginap` wajib bila dicentang) di bawah Kelas Gabungan. Mess UPDL = 0 untuk kelas ini. Lokasi tampil di daftar Jadwal (bawah judul), detail Kalender & dialog harian, kartu Dashboard "Peserta Menginap di Luar UPDL", kolom export Rekap Periode.
- Klik judul pembelajaran di daftar Jadwal membuka form Edit.
- Fix Link Zoom "hilang": penyebabnya metode kosong (jadwal hasil import). Form kini menampilkan placeholder "Pilih metode pembelajaran" (label/border merah), petunjuk di posisi Link Zoom saat metode kosong, dan simpan diblokir bila metode kosong. Zoom tetap hanya untuk DL/BL/HL. Diverifikasi testing agent (iteration_12, 100%).
- JP otomatis dari Master Judul: saat judul dipilih (atau saat edit, cocok berdasarkan kode lalu nama) JP diisi dari total_jp master dan kolom JP dikunci (read-only, info "Otomatis dari Master Judul"); bila master tidak punya JP, tetap bisa diisi manual. Import jadwal juga mengisi JP dari master (kode/nama).
- Field "No. Surat Penugasan" (`no_surat_penugasan`) di form, kolom kanan tepat di bawah Jenis Diklat (sejajar Metode).
- Menu "Rekap Peserta Reschedule" (/reschedule, koleksi `reschedule`): NIP, Nama, Unit Asal, Judul (pilih Jadwal Semula dari daftar jadwal → judul & tanggal otomatis), Jadwal Terbaru (pilih jadwal lain dengan judul dasar sama, abaikan akhiran "periode N"; tanggal bisa diubah manual), Alasan. CRUD + pencarian + filter tahun + export Excel (tanggal DD/MM/YYYY). Diuji testing agent (iteration_13) lalu perbaikan: pencocokan judul periode, 404 untuk id tidak valid/tidak ada, try/catch export & hapus. Export Rekap Periode + 5 kolom.
- Kotak tanggal (Bulanan) & judul hari (Mingguan) bisa diklik → dialog "Kegiatan [tanggal]" berisi semua kegiatan hari itu (judul, jenis, tanggal, ruang hari itu, metode, mess, instruktur) + total mess; klik kegiatan membuka detail. Mengikuti filter aktif.

## 2026-10-29 — Akun Pengguna & Kelola Akun
- Permintaan: "Buatkan akun untuk akses ke aplikasi ini dengan rincian sebagai berikut : - bagian pengajaran sebanyak 10 buah - bagian umum sebanyak 3 buah".
- Peran: admin, pengajaran, umum. Pengajaran & Umum = semua menu kecuali Kelola Akun.
- 13 akun (pengajaran01–10@, umum01–03@plnupdlsemarang.com, password acak) di-seed dari backend/users_seed.json (hash bcrypt, insert-only saat startup → ikut ke production saat publish).
- Menu admin "Kelola Akun" (/akun): tambah (password otomatis), ubah nama/bagian, aktif/nonaktif, reset password, hapus; tidak bisa menonaktifkan/menghapus akun sendiri. Nonaktif/reset membatalkan sesi lama (token_version). Diuji testing agent (iteration_14, 100%).

## 2026-10-30 — Riwayat Perubahan Data
- Menu "Riwayat Perubahan" (/riwayat, semua akun). Koleksi `activity_log` mencatat Tambah, Edit (hanya kolom yang berubah, dari→ke), Hapus (termasuk hapus massal), Import (per baris), Status Surat, Status Honor, Pembayaran Honor beserta nama/email/bagian akun & waktu.
- Filter judul, aksi, akun, rentang tanggal (WIB), paginasi 50/halaman. Diuji testing agent (iteration_15, 100%); perbaikan sesudahnya: filter tanggal berbasis WIB, nilai lama pada perubahan pembayaran honor, label tanggal.
- 2026-10-30: Export Excel Riwayat Perubahan (GET /api/activity-log/export) mengikuti filter aktif (judul, aksi, akun, tanggal WIB); kolom No, Waktu (WIB), Aksi, Judul, Tgl Mulai Jadwal, Nama Akun, Email, Bagian, Rincian Perubahan, Keterangan; baris info filter + waktu cetak, header beku & autofilter.
- 2026-10-30: Jenis Diklat "PURNABAKTI" ditambahkan ke dropdown (perilaku seperti jenis reguler, badge oranye).
- Jenis Diklat "PRAJABATAN" ditambahkan ke dropdown (perilaku reguler, badge cyan).
- Field "Pemberi Penugasan" (di bawah No. Surat Penugasan) & "Sumber Anggaran" (di sebelahnya): dropdown Bidang PMP/PKP/P&K/OEA1/OEA2/OEA3/EA1/EA2/SA; nonaktif & dikosongkan untuk IKP-KKJ dan PINJAM-SEWA (validasi backend); masuk export Rekap Periode (bersama No. Surat Penugasan) dan Riwayat Perubahan.
- Menu "Pembayaran Honorarium" (/pembayaran-honor, di bawah Kalender): daftar Jadwal (komponen Jadwal honorMode) hanya status Selesai, atau Berlangsung dengan JP > 80; PINJAM-SEWA dikecualikan; filter honor tetap ada; klik judul membuka dialog Pembayaran Honor Instruktur; tombol tambah/import disembunyikan.
- Filter Honor disembunyikan di halaman Jadwal (hanya ada di Pembayaran Honorarium); filter Surat disembunyikan di Pembayaran Honorarium. Badge merah di menu Pembayaran Honorarium = jumlah kelas layak honor (bukan kelas gabungan) dengan status honor "Belum Diproses"; diperbarui saat pindah halaman.
- Field opsional "Asal Unit Peserta" (teks bebas, di bawah Rencana Peserta) pada form Tambah/Edit Jadwal; tercatat di Riwayat Perubahan; kolom "Asal Unit Peserta" di export Rekap Periode (sheet Daftar Kelas); tampil di bawah judul pada daftar Jadwal/Pembayaran Honorarium bila diisi.
- Ruang "Lapangan Praktek"/"Lapangan Praktik" (tidak peka huruf besar/kecil) dianggap ruang bersama seperti ONLINE ZOOM: peringatan bentrok ruang di form & penanda bentrok di Kalender diabaikan (isSharedRoom di lib/roomUtils.js).
- Field "Kode Cost Center" & "Kode GL Account" (angka saja, di bawah Pemberi Penugasan/Sumber Anggaran) hanya tampil untuk semua jenis selain IKP-KKJ dan PINJAM-SEWA (rev. 2026-12-15; sebelumnya hanya LEADERSHIP, PIL, PENUGASAN*, PURNABAKTI, PRAJABATAN); dikosongkan otomatis untuk jenis lain (frontend & backend); tercatat di Riwayat Perubahan.
- Tidak ada batas jumlah instruktur per judul pembelajaran (teks "maks. 10" dihapus; frontend & backend tanpa limit).
- Form jadwal: "No. Surat Pemanggilan Peserta" & "No. Surat Bantuan Instruktur" kini dropdown "Isi nomor surat" (input teks nomor → status Sudah) / "Sedang diproses" (status_surat_* = Diproses, nomor kosong); sinkron dengan badge status surat di daftar Jadwal.
- Kolom tabel: halaman Pembayaran Honorarium menyembunyikan Tautan, Srt Peserta, Srt Instruktur, Rencana, Realisasi, Ruang; halaman Jadwal Pembelajaran menyembunyikan JP dan Honor.
- Filter "Pemberi Penugasan" & "Sumber Anggaran" di halaman Jadwal (client-side). Pesan "Tidak ada jadwal yang cocok dengan filter ini" + tombol Reset Filter saat filter menyembunyikan semua jadwal.
- Halaman "Rekap Penugasan Per Bidang" (awalnya "Rekap per Bidang") + Export Excel per tahun (GET /api/rekap/bidang/export?year=). (/rekap-bidang, GET /api/rekap/bidang?year=): per Bidang jumlah kelas, rencana & realisasi peserta sebagai Pemberi Penugasan dan Sumber Anggaran; baris "Belum diisi"; di luar IKP-KKJ & PINJAM-SEWA; filter tahun (tgl_mulai).
- Tandai VIP: per periode honor yang sudah diproses ada centang "Sudah diinput ke VIP" di dialog Pembayaran Honor (POST /api/honorarium/vip, tersimpan di honor_pembayaran.periode.vip/vip_at/vip_by, dipertahankan saat honor disimpan ulang, tercatat di Riwayat "Input VIP"). Kolom VIP di tabel Pembayaran Honorarium disembunyikan (atas permintaan; tanda VIP tetap di dialog & export). Export: switch "Hanya yang belum masuk VIP" (default aktif) + kolom "Sudah Input VIP"; setelah export muncul konfirmasi menandai baris yang sudah diproses sebagai VIP.
- Pembayaran Honorarium: kolom JP, tombol edit/hapus, dan centang hapus massal disembunyikan.
- Kolom "Sudah Input VIP" dihapus dari export Pembayaran Honorarium (filter "Hanya yang belum masuk VIP" tetap berlaku). Export Rekap Pembayaran Honor kini memakai kolom yang sama dengan export Pembayaran Honorarium (fungsi bersama _honor_xlsx), mengikuti filter periode/instruktur/status Rekap. Kedua export juga memuat kolom Nama Instruktur & NIP (setelah Angkatan) serta Kode Cost Center & Kode GL Account (setelah Sumber Anggaran, format teks) — total 21 kolom.
- Export Excel di menu Pembayaran Honorarium (POST /api/honorarium/export {ids} = baris yang tampil sesuai filter/urutan): satu baris per instruktur per periode mengajar; kolom Nomor, Kode, Judul, Jenis, Pemberi Penugasan, Sumber Anggaran (kosong untuk IKP-KKJ), Metode, Tgl Mulai/Selesai, Angkatan, Durasi JP Mengajar, Jumlah Honor, Kode Transaksi, Text Nama Kontrak, Catatan Text SAP, Tgl. Diproses, Status Bayar; baris Total.
- Catatan Text SAP (maks 50 karakter, di bawah Text Nama Kontrak, + salin, + kolom export Rekap Pembayaran Honor): LABEL-NAMA(8)-INST-JUDUL(21)-DD-MM-YY (tgl mulai jadwal), huruf besar. LABEL (rev. 2026-11): LCM (PENUGASAN LCM), ILSAM (PENUGASAN ILSAM & PENUGASAN HCBP), PURNA (PURNABAKTI), PRAJAB (PRAJABATAN), PROF (IKP-KKJ), PIL (PIL), KPM (LEADERSHIP), TNA (ACADEMY), ILSAM (PENUGASAN umum). Judul dipotong lebih pendek bila perlu agar total ≤ 50 karakter tanpa memotong tanggal.
- (2026-12-15) Jenis Diklat "OJT PRAJABATAN" ditambahkan ke dropdown (badge teal). Label Catatan Text SAP: "OJT". Belum termasuk field Cost Center/GL Account.
- (2026-12-15) Pencarian Judul Pembelajaran di form Tambah Jadwal kini bisa memakai judul ATAU kode pembelajaran; kode tampil di samping judul; pencarian berbasis "mengandung teks" (tidak fuzzy) untuk semua Combobox.
- (2026-12-15) Pencarian instruktur di form jadwal bisa memakai nama atau NIP (petunjuk "Cari nama atau NIP...").
- (2026-12-15) Field "Tanggal Surat Penugasan" (tgl_surat_penugasan, opsional, date) di bawah No. Surat Penugasan pada form jadwal; tersimpan & tercatat di Riwayat Perubahan. Masuk export Rekap Periode (sheet Daftar Kelas) setelah kolom No. Surat Penugasan.
- (2026-12-15) Peringatan Kode Cost Center/GL Account kosong: teks kuning di bawah field yang kosong; saat Simpan, muncul peringatan di footer form dan tombol berubah jadi "Tetap Simpan" (klik kedua menyimpan). Peringatan hilang bila kode diisi atau jenis diganti. Tidak memblokir simpan.
- (2026-12-15) "Bidang PKP" disembunyikan dari dropdown Pemberi Penugasan & Sumber Anggaran di form (data lama tetap tampil). Kode Cost Center & GL Account kini dropdown, tampil untuk semua jenis kecuali PINJAM-SEWA. GL: hanya 6105300200 (Beban Jasdik), terisi otomatis. Cost Center: IKP-KKJ → 8220230 (ManajerUdiklat8213), 82201332 (MB PLKSN PMBJ8213); jenis lain → daftar sesuai Sumber Anggaran (PMP 82200110–115, OEA1 82200120–124, EA2 82200130–135, P&K 82200140–145, OEA2 82200150–153, OEA3 82200160–163, SA 82200170–174, EA1 82200180–185). Ganti Sumber Anggaran → Cost Center dikosongkan bila tidak cocok. Kode lama di luar daftar tetap ditampilkan sebagai "kode lama". Daftar ada di frontend/src/components/BidangSelect.jsx.
- (2026-12-15) Kolom "Nama Cost Center" (dari CC_NAMES di server.py) ditambahkan setelah Kode Cost Center pada kedua export honor (Pembayaran Honorarium & Rekap Pembayaran Honor; fungsi bersama _honor_xlsx). Kode di luar daftar → kosong.
- (2026-12-15) Warna baris daftar jadwal per status: Draft/Terjadwal tanpa warna, Berlangsung hijau muda, Selesai oranye (di mode Pembayaran Honorarium, Selesai yang honornya belum selesai tetap merah muda). Ruang "Unit OJT" ditambahkan ke ruang bersama (bersama Zoom termasuk "Dummy Online Zoom", dan Lapangan Praktek) → cek bentrok ruang diabaikan.
- (2026-12-15) Syarat tampil di Pembayaran Honorarium (isHonorEligible di frontend/src/lib/constants.js, juga dipakai badge menu): selain PINJAM-SEWA, dan (Selesai, ATAU Berlangsung dengan JP > 80 ATAU rentang tgl_mulai–tgl_selesai > 14 hari kalender, dihitung inklusif).
- (2026-12-15) Kolom "No." (urut 1..n sesuai urutan & filter yang tampil) di paling kiri tabel Jadwal Pembelajaran dan Pembayaran Honorarium.
- (2026-12-16) Field "Peran" per instruktur (dropdown: Asesor, Asisten Instruktur, Coach, Instruktur, Koordinator Eksternal, Koordinator Internal, Mentor, Observer, Penguji, SME, Vendor Eksternal; default "Instruktur" untuk baris baru; data lama kosong). Disimpan di instruktur[].peran (fix 2026-12-16: payload simpan di TrainingFormDialog sebelumnya tidak menyertakan peran). Kolom "Peran" setelah NIP di kedua export honor (fungsi bersama _honor_xlsx); kosong → "-".
- (2026-12-16) Dashboard: bagian "Realisasi Pembayaran Honorarium" (GET /api/dashboard/honor, komponen HonorDashboard.jsx). Realisasi = periode honor diproses dengan status Dibayar Penuh/Dibayar Sebagian; 1 transaksi = 1 periode honor per instruktur. Tampil: total realisasi Rp, jumlah transaksi, sudah di VIP (Rp, transaksi, sisa belum VIP), grafik & tabel per Jenis Diklat, tabel VIP per Jenis Diklat, tabel per Peran (peran kosong → "Belum diisi"). Mencakup semua tahun secara default; filter Tahun & Bulan (param ?tahun=&bulan=) berdasarkan tanggal mulai periode mengajar (fallback tgl_mulai jadwal). Bulan tanpa tahun = bulan itu di semua tahun.
- (2026-12-16) Filter "Peran" di Pembayaran Honorarium saja (Semua Peran + daftar peran + "Belum diisi"): tampilkan jadwal yang punya ≥1 instruktur dengan peran itu. Export Pembayaran Honorarium (body.peran) dan tandai VIP juga hanya untuk instruktur dengan peran terpilih. Ikut tombol reset filter.
- (2026-12-16) Filter "Peran" di Rekap Pembayaran Honor (param ?peran= di /rekap/pembayaran-honor dan /export; "Belum diisi" untuk peran kosong). Tabel rekap menampilkan "Peran: ..." di bawah NIP.
- (2026-12-16) Tombol "Hanya yang belum masuk VIP" di Pembayaran Honorarium dihapus. Export Excel selalu berisi semua data honor (only_new=false) sesuai filter yang tampil di halaman. Popup "Tandai sudah diinput ke VIP?" tetap ada.
- (2026-12-21) Jenis IKP-KKJ: input No. Surat Penugasan & Tanggal Surat Penugasan dinonaktifkan (placeholder "Tidak diperlukan untuk IKP-KKJ") dan dikosongkan saat pilih IKP-KKJ; backend normalize_penugasan juga mengosongkan keduanya untuk IKP-KKJ.
- (2026-12-21) Badge kuning "Surat Penugasan belum diisi" di bawah judul pada Jadwal Pembelajaran (tidak di Pembayaran Honorarium) untuk jadwal selain IKP-KKJ yang No. Surat Penugasan-nya kosong (testid surat-penugasan-warning-{id}).
- (2026-12-22) Kode Cost Center diganti ke daftar kode baru (IKP-KKJ: 821300024I/821300064I; per Sumber Anggaran sesuai daftar user, mis. OEA2 820109044I..). 82200115 (Man Manj Pengetahuan) tampil tapi nonaktif di Bidang PMP. PINJAM-SEWA: kedua field kode tampil tapi nonaktif ("Tidak berlaku untuk PINJAM-SEWA"). CC_NAMES backend memuat kode lama + baru (nama di export). Kode "8820101024A" disimpan persis sesuai input user.
- (2026-12-22) Kode SRM PMP dikoreksi jadi "820101024A". Tombol "Ganti Kode Cost Center Lama (n)" di Jadwal Pembelajaran (CostCodeMigrate.jsx, hanya tampil bila ada kode lama) → konfirmasi → POST /api/cost-center/migrate mengganti kode lama ke kode baru dengan nama sama (OLD_CC_MAP di server.py, termasuk 8820101024A→820101024A; 82200115 tidak diubah), tiap perubahan tercatat di Riwayat (detail "Ganti kode lama massal"). GET /api/cost-center/old-count.
- (2026-12-22) Kode Cost Center versi ke-3 (aktif): IKP-KKJ 82201330/82201332; per bidang sesuai daftar user (mis. PMP 8212110.., OEA2 82200150.., OEA3 8212160/8220161/82200160/82200161). server.py: OLD_CC_NAMES (versi 1+2 + 8820101024A), CURRENT_CC, CC_NAMES gabungan (current menang), OLD_CC_MAP = kode lama → kode aktif dengan nama sama. BidangSelect.jsx CC_IKP/CC_BIDANG diperbarui (FE==BE dicek). 82200160/82200161 kini bernama Niaga/Cust Exp (dulu SRM OEA3/Distr) — tidak bisa dimigrasi otomatis.
- (2026-12-22) Master Kode Cost Center (/master/cost-center, MasterCostCenter.jsx, nav Master): staff bisa tambah, ganti nama, aktif/nonaktif kode per kelompok (IKP-KKJ + 8 bidang). Koleksi master_cost_center di-seed sekali dari CURRENT_CC (44 kode) jika kosong. Kode & kelompok tidak bisa diubah (server 400). Dropdown form (BidangSelect useCostCenters) dan Nama Cost Center di export honor (cc_names()) membaca master. Tombol ganti kode lama memakai old_cc_map() dari master. Teruji: testing agent iteration_19 (UI 100%), fix 404 id tidak valid.
- (2026-12-22) Kode GL Account dikelola di halaman yang sama (tab "Kode GL Account", GlAccountSection.jsx; nav "Master Kode CC & GL"). Koleksi master_gl_account (seed 6105300200 Beban Jasdik), GET/POST/PUT /api/master/gl-account (kode tak bisa diubah, duplikat 400). Form jadwal: dropdown GL dari master; terisi otomatis hanya jika tepat 1 kode aktif; kode nonaktif tampil "· nonaktif".
- (2026-12-23) Self-hosting package in /app/deploy: PANDUAN_INSTALASI.md (Docker, Ubuntu manual, Windows+NSSM, VPS+Atlas, Render/Railway, migrasi mongodump/restore, HTTPS, backup, update, troubleshooting), docker-compose.yml (mongo:7, backend, frontend nginx), backend/frontend Dockerfiles (+ per-Dockerfile .dockerignore), nginx.conf, requirements-selfhost.txt (no emergentintegrations), .env.example. Verified: venv install + uvicorn login/trainings/export 200 on temp DB (dropped); craco build with empty REACT_APP_BACKEND_URL; nginx.conf serves SPA deep links + proxies /api. Docker itself not available in preview, compose not run.























- Text Nama Kontrak otomatis per instruktur per periode di dialog Pembayaran Honor (+ tombol salin) dan kolom baru di export Rekap Pembayaran Honor. Format: "HONOR {Jenis Diklat} - {Judul} Angkatan {n} {Nama Instruktur} ({dd-mm-yyyy} s.d {dd-mm-yyyy})".

## Backlog / Future (P2, optional)
- seed_admin mengembalikan password admin ke nilai .env setiap restart (perilaku lama).
- Batasan percobaan login (brute-force lockout).
- Ganti native date input dengan shadcn Calendar untuk konsistensi.
- Single source of truth untuk STATUS_BAYAR_OPTIONS (saat ini duplikat di Jadwal.jsx & constants.js).
- Refactor server.py (>1100 baris) jika ada penambahan besar berikutnya.

## Deployment Note
Perubahan di /app hanya memengaruhi PREVIEW. User harus redeploy/re-publish agar terlihat di production. Data production terpisah dari preview.
