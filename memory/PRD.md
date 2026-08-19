# PRD — RENDIKLAT: Pengelolaan Jadwal Pembelajaran

## Problem Statement (original)
Buatkan aplikasi pengelolaan jadwal pembelajaran dengan fitur seperti pada spreadsheet (Rencana Diklat PLN Pusdiklat UPDL Semarang). Tambahkan fitur penambahan instruktur tiap judul pembelajaran sampai 10 instruktur dengan jumlah jam mengajar diinputkan masing-masing.

## Architecture
- Backend: FastAPI + Motor/MongoDB. JWT (Bearer) auth. Routes under /api.
- Frontend: React (CRA/craco) + Tailwind + Shadcn UI + Recharts. Token in localStorage (`rd_token`).
- Seed: 38 trainings imported from spreadsheet (seed_data.json) + admin on startup.

## User Personas
- Admin Diklat (UPDL Semarang): mengelola judul pembelajaran, jadwal, instruktur; melihat rekap.

## Core Requirements (static)
- JWT login (admin seeded).
- CRUD Judul Pembelajaran: kode, nama, jenis diklat (IKP-KKJ/ACADEMY/LEADERSHIP/PIL/PENUGASAN), metode (SL/DL/HL), tgl mulai/selesai, angkatan, jumlah peserta, ruang, JP, status.
- Instruktur: sampai 10 per judul, tiap instruktur punya nama, NIP, no HP, jam mengajar (input masing-masing). Backend enforces max 10.
- Dashboard rekap: total kelas, JP, instruktur, jam mengajar, peserta; chart per jenis & status.
- Kalender bulanan menampilkan event diklat sesuai rentang tanggal.
- Filter jenis diklat + status + pencarian.

## Implemented (2026-06)
- Auth (login/me), Trainings CRUD + validation, Dashboard stats API.
- Login UI (glassmorphism), sidebar layout, Dashboard, Jadwal table + filters + instructor popover, TrainingForm dialog with dynamic up-to-10 instructor sub-form, Kalender month grid.
- Seeded 38 trainings with real instructor data.
- Tested: backend 12/12 pytest, frontend Playwright 100% of flows. Fixed `_id`→`id` serialization bug.

## Backlog / Next
- P1: Export ke Excel/PDF; import langsung dari file .xlsx.
- P1: Manajemen master instruktur (reuse across judul) & profesi.
- P2: Weekly view; user roles beyond admin; honor/JP calculation per instruktur.
