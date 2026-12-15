# Prosedur Cadangan Database & Tanggap Insiden Keamanan (Fase 3.4)

Dokumen ini menjadi panduan praktis bagi Pengelola Aplikasi (*Project Owner* / Admin Sekolah) untuk menjaga kelangsungan data sekolah di paket gratis Supabase dan menangani insiden keamanan secara cepat dan terukur.

---

## 1. Prosedur Cadangan & Latihan Pemulihan Database (*Backup & Restore Drill*)

> **Catatan Paket Gratis Supabase:** Paket gratis Supabase memiliki batas ukuran database sekitar **500 MB** dan tidak selalu menyediakan pemulihan otomatis harian (*Point-in-Time Recovery*) seperti paket berbayar. Oleh karena itu, lakukan pencadangan manual berkala (minimal **sebulan sekali** serta **sebelum dan sesudah ujian/akhir semester**).

### A. Cara Membuat Cadangan (*Backup*) Manual
1. Siapkan perangkat yang terpasang utilitas `pg_dump` (bagian dari PostgreSQL Client) atau jalankan dari lingkungan aman.
2. Ambil tautan koneksi database langsung (*Direct Connection*) dari dasbor **Supabase → Project Settings → Database** (jangan simpan tautan ini di dalam kode atau chat).
3. Jalankan perintah berikut untuk menyimpan cadangan terkompresi dengan tanggal hari ini:
   ```bash
   pg_dump "$DATABASE_URL" --format=custom --no-owner --no-privileges -f "cadangan-kasiaar-$(date +%Y-%m-%d).dump"
   ```
4. Simpan file `.dump` hasil cadangan di penyimpanan terenkripsi/terbatas milik sekolah (misalnya Google Drive khusus Admin sekolah dengan autentikasi 2 langkah). **Jangan pernah mengunggah file cadangan ke GitHub.**

### B. Latihan Pemulihan (*Restore Drill*) Sebelum Data Nyata Masuk
Cadangan baru dianggap sah jika sudah pernah diuji untuk dipulihkan:
1. Buat **1 proyek Supabase sementara khusus uji coba** (jangan pernah menimpa database produksi saat latihan).
2. Pulihkan file `.dump` ke database uji coba:
   ```bash
   pg_restore --dbname="$STAGING_TEST_DATABASE_URL" --clean --if-exists --no-owner --no-privileges "cadangan-kasiaar-YYYY-MM-DD.dump"
   ```
3. Hubungkan deployment staging sementara ke database hasil pemulihan, lalu periksa:
   - Admin dapat login.
   - Jumlah siswa, kelas, nilai, presensi, dan tugas online sama dengan sebelum cadangan.
   - Halaman **Pengaturan → Log Audit Keamanan** menampilkan riwayat yang utuh.
4. Catat tanggal dan durasi pemulihan pada tabel di bawah, lalu hapus proyek uji sementara agar tidak memakai kuota gratis.

| Tanggal Latihan | Pelaksana | Ukuran Cadangan | Durasi Pemulihan | Hasil Verifikasi |
| --- | --- | --- | --- | --- |
| _YYYY-MM-DD_ | _Nama Admin_ | _... MB_ | _... menit_ | _Berhasil / Gagal_ |

---

## 2. Panduan Tanggap Insiden Keamanan (*Incident Runbook*)

### Skenario 1: Kunci Rahasia Diduga Bocor (`BETTER_AUTH_SECRET`, `DATABASE_URL`, atau Kunci Storage)
1. **Segera ganti (*rotate*) rahasia di sumbernya:**
   - Jika `DATABASE_URL` bocor: buka **Supabase → Project Settings → Database → Reset database password**, lalu perbarui `DATABASE_URL` di Vercel dan GitHub Secrets.
   - Jika `BETTER_AUTH_SECRET` bocor: buat kunci acak baru minimal 32 karakter (`openssl rand -hex 32`), pasang di **Vercel → Environment Variables**, lalu lakukan **Redeploy** produksi. Semua sesi lama otomatis menjadi tidak berlaku dan seluruh pengguna wajib login ulang.
   - Jika kunci Supabase Storage / R2 bocor: cabut kunci lama di dasbor layanan, buat kunci baru, perbarui di Vercel, dan redeploy.
2. Periksa riwayat commit GitHub; jika sempat ter-commit, hubungi tim teknis untuk membersihkan riwayat git dan pastikan `.gitignore` tetap melindungi `.env*`.
3. Periksa **Pengaturan → Log Audit Keamanan** untuk memastikan tidak ada aktivitas mencurigakan selama masa kebocoran.

### Skenario 2: Akun Admin, Kepala Sekolah, atau Guru Diduga Diambil Alih
1. **Kunci akses segera:**
   - Untuk akun Guru/Kepala Sekolah/Siswa: Admin masuk ke **Pengaturan → Manajemen Pengguna** (atau **Data Dasar → Siswa**) lalu klik **Generate Ulang Kata Sandi**. Pengguna akan dipaksa mengganti kata sandi saat login berikutnya.
   - Untuk akun Admin sendiri: jalankan workflow GitHub Actions **Seed Admin Awal** dengan opsi reset kata sandi Admin (`db:reset-admin`), atau ganti sandi lewat **Pengaturan → Akun**.
2. **Hapus sesi aktif akun terdampak** di tabel `sessions` lewat **Supabase SQL Editor**:
   ```sql
   DELETE FROM sessions WHERE user_id = '<ID_PENGGUNA_TERDAMPAK>';
   ```
3. **Telusuri jejak aktivitas** di menu **Pengaturan → Log Audit Keamanan** (saring berdasarkan nama pelaku dan rentang tanggal) untuk mengecek apakah ada nilai, akun, atau data yang sempat diubah atau diekspor.
4. Kembalikan data yang diubah tidak sah (atau pulihkan dari cadangan jika kerusakan luas) dan sampaikan kata sandi baru ke pemilik akun melalui jalur komunikasi terverifikasi.

### Skenario 3: Dugaan Akses Tidak Sah ke Data Siswa / Catatan Konseling
1. Catat waktu kejadian, akun yang terlibat, dan alamat IP dari **Pengaturan → Log Audit Keamanan** serta log fungsi Vercel (*Vercel Logs*).
2. Jika masih berlangsung, nonaktifkan sementara deployment di Vercel atau rotasi `BETTER_AUTH_SECRET` untuk mengeluarkan seluruh sesi aktif.
3. Simpan bukti log audit dan log server sebelum melakukan pembersihan.
4. Laporkan kejadian secara transparan kepada Kepala Sekolah dan pengelola data sekolah untuk tindak lanjut sesuai kebijakan sekolah.

### Skenario 4: Kapasitas Database Paket Gratis Mendekati Batas (500 MB)
1. Pantau ukuran database secara berkala di **Supabase → Project Settings → Usage**.
2. Jika pemakaian melewati **75% (±375 MB)**:
   - Buat cadangan `.dump` lengkap terlebih dahulu.
   - Ekspor rekap laporan PDF/Excel untuk tahun ajaran lama sebagai arsip sekolah.
   - Evaluasi apakah perlu menghapus data uji coba lama atau mempertimbangkan peningkatan kapasitas database bersama Kepala Sekolah.
