# Hotel Booking System

Sistem pemesanan kamar hotel full-stack untuk **Grand Nusantara Hotel**, dibangun menggunakan **NestJS**, **Prisma ORM (MySQL)**, dan **React (Vite + TypeScript + Tailwind CSS)**.

## Fitur Utama

- **Autentikasi & Otorisasi (JWT + Role):** Register, Login, Profil User (`GET/PATCH /auth/me`), serta pemisahan role `GUEST` dan `ADMIN`.
- **Cek Ketersediaan Kamar:** Pencarian kamar kosong berdasarkan rentang tanggal *check-in* & *check-out* (`GET /rooms/available`).
- **Anti-Double Booking:** Menggunakan `prisma.$transaction()` pada `POST /bookings` untuk mencegah dua tamu memesan kamar yang sama di tanggal yang bertumpuk.
- **Simulasi Pembayaran:** Memilih metode pembayaran dan mencatat transaksi (`POST /payments`) yang otomatis mengubah status booking menjadi `CONFIRMED`.
- **Admin Dashboard (`/admin`):** Ringkasan pendapatan, manajemen kamar (tambah/hapus), dan pemantauan seluruh booking.
- **Dokumentasi API (Swagger):** Tersedia di `http://localhost:3000/api`.

## Tech Stack

- **Backend:** NestJS, TypeScript, Prisma ORM, MySQL, Passport JWT, Bcrypt, Swagger
- **Frontend:** React, Vite, TypeScript, Tailwind CSS, React Router

## Cara Menjalankan

### 1. Backend
```bash
cd backend
npm install
# Sesuaikan DATABASE_URL di .env (MySQL)
npx prisma migrate dev --name init
node prisma/seed.ts
npm run start:dev
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

## Akun Demo (dari Seeder)

- **Admin:** `admin@hotel.com` / `admin123`
- **Guest:** `guest@hotel.com` / `guest123`
