# Panel admin Octa Tirta

Panel dibuat dengan HTML, CSS, dan JavaScript biasa. Express menyajikan halaman statis dan API dari satu alamat. Konten, sesi login, serta media memerlukan server Express dan MySQL. Tidak ada proses PHP.

## Membuka panel

1. Nyalakan MySQL. Buka **Jalankan CMS.bat** di folder Octatirtainvestment. Biarkan jendela server tetap terbuka.
2. Buka [panel admin](http://127.0.0.1:3110/admin) dan masuk dengan akun CMS. Akun awal ada di ADMIN_EMAIL dan ADMIN_PASSWORD dalam file lokal Octa-Tirta-Backend/.env.
3. Klik nama akun di bawah sidebar untuk membuka profil atau keluar. Ganti kata sandi awal lewat Profil saya. File .env tidak ikut berubah.
4. Klik **Lihat website** untuk memeriksa [halaman publik](http://127.0.0.1:3110/). Muat ulang halaman publik setelah menyimpan.

## Mengelola konten

- Di **Halaman**, klik **Ubah** lalu **Bagian halaman** untuk mengatur konten setiap bagian. Gunakan **Galeri proyek** dari formulir portofolio untuk mengelola gambar tambahan.
- Artikel mendukung draf, jadwal terbit WIB, dan editor teks dengan mode HTML. Jika terjemahan Inggris kosong, website memakai bahasa Indonesia.
- Untuk mengatur orang, tambahkan **Data Orang** lebih dulu lalu tempatkan di Manajemen, Tim Ahli, atau Bersertifikat.
- Gunakan **Sampah** untuk memulihkan data. Pengaturan dan log tidak memiliki Sampah. Hapus permanen tidak tersedia.
- **Umum & Kontak**, Menu, Teks Website, Pengguna, dan Log Aktivitas khusus Super Admin. Token berlaku maksimal 8 jam dan berakhir saat server dimulai ulang.
- Data bertingkat yang sudah ada bisa diubah lewat formulir. Penambahan struktur baru pada blok khusus masih menggunakan JSON.

## Struktur

index.html memuat sidebar dan halaman melalui admin.js. fields.js mendefinisikan menu dan kolom. records.js menangani tabel dan formulir. editor.js menangani isi artikel dan blok. Template publik berada di HTML asli dan mengambil data melalui website.js. Salin berkas frontend bersama backend dan uploads saat memindahkan instalasi. Untuk setup baru ikuti README backend.

Jangan menyimpan kata sandi di folder ini. Buka lewat server Express agar rute, sesi dan API tersedia. Publikasi HTML sendiri ke GitHub Pages tidak menjalankan API.
