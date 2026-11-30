# NZE.ID — Boutique Fashion & Hijab

Aplikasi e-commerce menggunakan React, TypeScript, Vite, Tailwind CSS, Express, dan MySQL.

## Struktur proyek

- `frontend/` berisi aplikasi React, halaman, komponen, aset, dan konfigurasi Vite.
- `backend/` berisi entry point Express (`backend/server.ts`) dan API/repository MySQL (`backend/server/`).
- `shared/` berisi tipe TypeScript dan perhitungan geospasial yang digunakan frontend maupun backend.
- `public/`, konfigurasi database, dan berkas package tetap dikelola dari root repository.

Jalankan semua perintah npm dari root repository agar konfigurasi `.env` dan database tetap ditemukan.

## Menyiapkan database Laragon

1. Jalankan MySQL melalui Laragon.
2. Impor `nze_fashion (6).sql` yang disediakan ke MySQL untuk mempertahankan data toko yang sudah ada. Jika memulai dari database kosong, jalankan `migration_nze_fashion.sql` sebagai gantinya.
3. Salin `.env.example` menjadi `.env`, lalu sesuaikan kredensial MySQL. Atur `AUTH_SECRET` dengan rahasia acak minimal 32 karakter. Contoh generator di PowerShell:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Tempel hasil generator sebagai nilai `AUTH_SECRET` di `.env`.

Server membaca konfigurasi `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, dan `MYSQL_DATABASE` (default `nze_fashion`). Server hanya berjalan dengan MySQL yang terhubung; jika koneksi atau skema gagal, error ditampilkan dan aplikasi tidak beralih ke data contoh lokal. Kolom tambahan untuk versi pesanan dan snapshot alamat akan ditambahkan secara aman saat server mulai.

## Menjalankan aplikasi

```powershell
npm install
npm run dev
```

Buka `http://localhost:3000`. Perintah `npm run dev` menjalankan Express dan Vite bersama-sama. Untuk build produksi, jalankan `npm run build`, lalu jalankan `npm start` dengan `NODE_ENV=production` dan konfigurasi `.env` yang sama.

## Catatan data

- Katalog, akun, zona, voucher, stok, ulasan, dan pesanan dibaca atau disimpan ke MySQL `nze_fashion`.
- Hash kata sandi bcrypt dari data impor tetap dapat digunakan; setelah login berhasil, hash tersebut ditingkatkan menjadi scrypt.
- Produk tidak di-seed ulang ketika database berisi data. Migration menggunakan `INSERT IGNORE` agar data yang sudah ada tidak ditimpa.
