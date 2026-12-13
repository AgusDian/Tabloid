# Tabloid Layout Agent (32 Halaman)

Paket awal aplikasi web untuk menampung setoran berita dan foto dari wartawan serta mengelola peta 32 halaman tabloid, terhubung ke **Neon** dan siap di-deploy ke **Cloudflare Pages**.

## Fitur Utama di Paket Awal Ini
1. **Form Setoran Wartawan:**
   - Input nama wartawan, wilayah/rubrik, judul, isi berita (copas langsung), target halaman (`1`–`32`), slot berita (`1` atau `2`), info sambungan (`baca ... hal. XX` / `sambungan dari hal. XX`), dan lampiran foto + *caption* + kredit foto.
2. **Peta & Pengaturan 32 Halaman:**
   - Kotak halaman `1`–`32` dengan pilihan mode warna (**Color** / **BW**) dan kapasitas berita (**1** atau **2** berita per halaman).
   - **Penurunan kapasitas `2` -> `1` berita:** Memunculkan pilihan berita yang dipertahankan, sedangkan berita lainnya bisa **disembunyikan (`hidden` — tetap tersimpan & bisa dipindah ke halaman lain)** atau **dihapus**.
   - **Batas maksimal foto (berlaku untuk Color & BW):** Maksimal **5 foto** untuk 1 berita/halaman; maksimal **3 foto per berita** jika 1 halaman berisi 2 berita.
   - **Auto-Fit Font & Foto:** Saat kekurangan teks, ukuran font otomatis naik hingga maksimal **`11pt`** dan foto diperbesar proporsional; saat kelebihan teks, font otomatis turun hingga minimal **`8.5pt`**, foto **tidak dikecilkan**, dan muncul saran hapus foto jika melewati batas aturan.
3. **Pratinjau & Cetak PDF Utuh 32 Halaman:**
   - Menyusun pratinjau berurutan halaman `1`–`32` lengkap dengan *running footer* terbitan dan tombol cetak/simpan sebagai PDF (`Ctrl+P` / `Print -> Save as PDF`).

## Cara Pakai Singkat
1. Pastikan tabel di **Neon** sudah dibuat lewat SQL Editor.
2. Unggah file-file di dalam folder ini ke repositori GitHub `AgusDian/Tabloid`.
3. Hubungkan repositori `AgusDian/Tabloid` ke **Cloudflare Pages** (Build output directory: `public`).
4. Tambahkan *Environment Variable* `DATABASE_URL` berisi *Connection String* Neon kamu di pengaturan Cloudflare Pages, lalu *deploy*.
5. mantap
