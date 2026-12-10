# Hotel Booking System — Grand Nusantara Hotel

Sistem pemesanan kamar hotel **full-stack** untuk **Grand Nusantara Hotel**, dibangun menggunakan **NestJS**, **Prisma ORM (MySQL)**, dan **React (Vite + TypeScript + Tailwind CSS)**. Proyek ini mencakup alur pemesanan tamu secara menyeluruh hingga **Admin Console** untuk operasional hotel.

---

## Fitur Utama

### 1. Sisi Tamu (Guest Experience)
- **Autentikasi & Otorisasi (JWT + Google OAuth + Role):** Register, Login, Login/Register dengan Google OAuth, serta pemisahan hak akses `GUEST` dan `ADMIN`.
- **Pencarian & Filter Lanjutan:** Cari kamar tersedia berdasarkan rentang tanggal *check-in* & *check-out* (`GET /rooms/available`), tipe kamar (`STANDARD`, `DELUXE`, `SUITE`), kapasitas tamu, harga maksimal, dan status ketersediaan.
- **Detail Kamar & Checkout Interaktif:** Galeri foto multi-slide dengan lightbox, tab informasi kamar, perhitungan otomatis jumlah malam dan tamu tambahan, serta notifikasi *toast*.
- **Kode Promo & Diskon:** Mendukung kode promo (`GRAND10` -10%, `VIP15` -15%, `WEEKEND20` -20%) yang divalidasi di frontend maupun backend (`POST /bookings`).
- **Anti-Double Booking:** Menggunakan `prisma.$transaction()` pada `POST /bookings` untuk mencegah dua tamu memesan kamar yang sama di tanggal yang bertumpuk.
- **Pembayaran & Cetak E-Ticket:** Simulasi pembayaran (`POST /payments`) yang mengubah status booking menjadi `CONFIRMED`, serta tombol **Cetak E-Ticket** di halaman **Booking Saya** untuk mencetak atau menyimpan bukti reservasi dalam format PDF.

### 2. Admin Console (`/admin`)
- **Ringkasan Operasional:** KPI utama, grafik tren, agenda tamu hari ini, antrean prioritas, dan **Log Aktivitas Admin (Audit Trail)**.
- **Data Tamu & Detail Tamu:** Manajemen daftar tamu, filter status/tier (`VIP Platinum`, `VIP Gold`, `Corporate`, `Member`), serta halaman sub-view **Detail Tamu** lengkap dengan rincian menginap, folio tagihan, dan permintaan concierge.
- **Kelola Kamar & Edit Kamar Penuh:** Tambah/hapus kamar, halaman **Edit Kamar** 12-kolom (informasi dasar, tarif & kapasitas, pill fasilitas interaktif, upload foto langsung), serta **Kalender Okupansi 7 Hari**.
- **Housekeeping & Folio Tagihan:** Pemantauan kondisi kesiapan kamar dan rekap tagihan/pelunasan tamu.
- **Ekspor Data CSV:** Unduh laporan data tamu, reservasi, dan folio tagihan langsung dalam format `.csv`.

---

## Tech Stack

- **Backend:** NestJS, TypeScript, Prisma ORM, MySQL 8.0, Passport JWT, Bcrypt, Class Validator, Swagger, Vitest
- **Frontend:** React, Vite, TypeScript, Tailwind CSS, React Router
- **Deployment:** Docker & Docker Compose (`mysql`, `backend`, `frontend` Nginx)

---

## Struktur Proyek

```text
Hotel-Booking-System/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma      # Skema database MySQL (User, Hotel, Room, Booking, Payment, Review)
│   │   └── seed.ts            # Data awal (admin, 10 tamu, 12 kamar, 10 booking, 10 ulasan)
│   ├── src/
│   │   ├── auth/              # JWT, Google OAuth, & Role Guard
│   │   ├── bookings/          # Transaksi booking, validasi promo, & unit test
│   │   ├── hotels/            # Data hotel & ulasan
│   │   ├── payments/          # Pencatatan & konfirmasi pembayaran
│   │   └── rooms/             # CRUD kamar & cek ketersediaan
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/        # HotelLogo & komponen UI
│   │   ├── pages/             # HotelsPage, RoomDetailPage, MyBookingsPage, AdminDashboardPage, dll.
│   │   └── lib/               # Helper API fetch & autentikasi
│   └── Dockerfile
└── docker-compose.yml
```

---

## Akun Seeder & Kode Promo

Setelah menjalankan `seed.ts`, akun berikut tersedia untuk pengujian:

- **Admin Console (`/admin`):**
  - Email: `admin@hotel.com`
  - Password: `password123`
- **Tamu (Guest):**
  - Gunakan akun tamu hasil seeder (mis. `prabu.wijaya@nusantara.id` / `password123`) atau daftar akun baru / login dengan Google.
- **Kode Promo Aktif:**
  - `GRAND10` — Diskon 10%
  - `VIP15` — Diskon 15%
  - `WEEKEND20` — Diskon 20%

---

## Cara Menjalankan

### Opsi A: Menjalankan Secara Lokal

#### 1. Backend
```bash
cd backend
npm install
# Sesuaikan DATABASE_URL dan JWT_SECRET di file .env
npx prisma migrate dev --name init
npx ts-node prisma/seed.ts
npm run start:dev
```
Backend berjalan di `http://localhost:3000` dan dokumentasi **Swagger API** tersedia di `http://localhost:3000/api`.

#### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Frontend berjalan di `http://localhost:5173`.

### Opsi B: Menjalankan dengan Docker Compose
```bash
docker compose up -d --build
```
- **Frontend:** `http://localhost:8080`
- **Backend API:** `http://localhost:3000`
- **MySQL:** `localhost:3306`

---

## Pengujian (Testing)

Jalankan unit test backend menggunakan Vitest:
```bash
cd backend
npm test
```

Untuk memverifikasi build produksi frontend & backend:
```bash
cd backend && npm run build
cd frontend && npm run build
```
