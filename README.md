# Manga Reader

Aplikasi web untuk membaca manga lewat ekstensi Mihon/Tachiyomi. Ekstensi berupa APK Android dan tidak bisa berjalan di browser, jadi [Suwayomi-Server](https://github.com/Suwayomi/Suwayomi-Server) yang menjalankannya, dan aplikasi ini memakai API-nya.

    browser  ->  server.mjs (port 5180)  ->  Suwayomi-Server (port 4567)  ->  ekstensi

Butuh Node.js 20 atau lebih baru. Tidak ada dependensi npm.

## Menjalankan

    npm run demo    # data contoh, tanpa Suwayomi
    npm start       # memakai Suwayomi yang sedang berjalan

Buka http://localhost:5180.

`npm start` membutuhkan Suwayomi-Server yang sudah berjalan. Unduh dari [halaman rilisnya](https://github.com/Suwayomi/Suwayomi-Server/releases) dan atur `server.ip = "127.0.0.1"` di `server.conf` supaya hanya bisa diakses dari komputer sendiri.

| Variabel | Bawaan | Kegunaan |
|---|---|---|
| `SUWAYOMI_URL` | `http://127.0.0.1:4567` | Alamat Suwayomi |
| `PORT` | `5180` | Port aplikasi ini |
| `HOST` | `127.0.0.1` | Isi `0.0.0.0` untuk membuka dari HP di Wi-Fi yang sama. Tidak ada login, jadi pakai hanya di jaringan yang dipercaya. |

## Isi kode

- `server.mjs`: menyajikan `public/` dan meneruskan `/api/*` ke Suwayomi
- `demo.mjs`: tiruan API untuk mode demo
- `public/js/api.js`: semua panggilan GraphQL
- `public/js/app.js`: rute halaman
- `public/js/views/`: satu file per halaman (perpustakaan, jelajah, detail, ekstensi, layar baca)

Ditulis untuk API Suwayomi v2.4.

Repo ini tidak berisi manga atau ekstensi. Aplikasi ini untuk pemakaian pribadi dan tidak punya login, jadi jangan dibuka ke internet umum.
