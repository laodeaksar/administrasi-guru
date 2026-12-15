# Kasiaar — Aplikasi Web Administrasi Guru

**Kasiaar** adalah aplikasi web administrasi guru berbasis **Kurikulum Merdeka** untuk mencatat **jurnal mengajar**, **presensi siswa**, **penilaian berbobot**, **pemantauan kelas perwalian**, **dasbor peran**, serta **ekspor laporan PDF dan Excel**.

Seluruh teknologi yang digunakan berlisensi terbuka dan dapat dijalankan pada paket gratis (*free tier*).

---

## Fitur Utama

- **Autentikasi & Hak Akses 4 Peran:** Admin, Kepala Sekolah, Guru (sekaligus dapat menjadi Wali Kelas berdasarkan penetapan kelas), dan Siswa.
  - Guru, Kepala Sekolah, dan Admin masuk memakai **email**.
  - Siswa masuk memakai **NISN**.
  - Tidak ada pendaftaran mandiri; seluruh akun dibuat oleh Admin dan pengguna wajib mengganti kata sandi saat login pertama.
- **Pengaturan Sekolah:** Identitas sekolah, Tahun Ajaran & Semester aktif, aturan Penilaian (rentang nilai, batas ketercapaian/KKTP, dan aturan remedial), aturan Presensi (status Sakit/Izin), **Pengaturan Unggah File** (aktif/nonaktif unggah baru, pilihan penyedia server, batas ukuran 1–4 MB, dan format file diizinkan — berlaku seragam untuk Bank Materi & Perangkat Ajar), serta Manajemen Akun dengan tombol *Generate* kata sandi.
- **Data Dasar & Jadwal Mengajar:** Kelas (beserta Wali Kelas), Siswa (beserta penempatan kelas dan pembuatan akun NISN), Mata Pelajaran, Penugasan Mengajar, dan Jadwal Mengajar per hari.
- **Jurnal Mengajar & Presensi:** Pencatatan jurnal dan presensi seluruh siswa kelas dalam satu form dan satu simpan atomik (*semua tersimpan bersama atau batal bersama*), pencegahan duplikasi pertemuan di tanggal yang sama, serta rekap persentase kehadiran per bulan dan per semester.
- **Penilaian & Kelas Perwalian:** Kategori penilaian per kelas-mapel dengan total bobot wajib **100%**, pencatatan nilai asesmen dan remedial, perhitungan nilai akhir otomatis di server, serta halaman **Kelas Perwalian** (hanya membaca) untuk Wali Kelas.
- **Dasbor, Progres Ketercapaian Materi & Ekspor Laporan:** Dasbor sesuai peran (jadwal hari ini, grafik kehadiran, progres materi per penugasan guru yang otomatis memakai target dari **Prosem disetujui** dengan cadangan target manual lewat modal **Atur Target**, penanda **Tertinggal** di bawah 50% bagi Kepala Sekolah, status kelengkapan administrasi per guru, serta ringkasan **Tugas Online** untuk Siswa, Guru, dan Kepala Sekolah) dan ekspor **PDF** serta **Excel** untuk Jurnal Mengajar, Rekap Presensi, dan Daftar Nilai.
- **Catatan Sikap & Konseling:** Pencatatan karakter positif, pelanggaran tata tertib, prestasi non-akademik, dan konseling oleh Guru untuk siswa di kelas yang diampu, dengan isolasi akses ketat (Guru pencatat, Wali Kelas untuk kelas perwaliannya, dan Kepala Sekolah hanya membaca; Admin dan Siswa tidak memiliki akses).
- **Kalender Akademik & Hari Efektif:** Pengaturan hari libur nasional, libur sekolah, dan kegiatan non-belajar oleh Admin (`/pengaturan/kalender-akademik`), tampilan kalender baca-saja untuk seluruh peran (`/kalender-akademik`) dengan popover detail agenda, perhitungan hari efektif semester otomatis di server (mengikuti pola 5 atau 6 hari masuk sekolah di `/pengaturan/sekolah`), penanda libur di Jadwal & Dasbor, serta pemblokiran pencatatan jurnal baru pada hari libur/akhir pekan di `/jurnal-mengajar/catat`.
- **Bank Materi Ajar:** Penyimpanan presentasi, modul PDF, tautan video, dan LKPD oleh Guru melalui tautan online (selalu aktif) maupun unggah file opsional (maksimal 4 MB; PDF, PPT/PPTX, DOC/DOCX, JPG/PNG) via Supabase Storage atau Cloudflare R2. Kepala Sekolah dan Siswa hanya membaca.
- **Perangkat Ajar (CP/ATP, Modul Ajar, Prota & Prosem):** Form digital Standar Kurikulum Merdeka (Kemendikbudristek) bagi Guru untuk menyusun CP & ATP, Modul Ajar, Program Tahunan (Prota), dan Program Semester (Prosem) dengan lampiran file opsional bila unggah file aktif. Khusus Prota & Prosem, hari efektif dan pekan efektif dihitung otomatis di server dari Kalender Akademik disertai saran JP/pertemuan mingguan dari Jadwal Mengajar. Mendukung alur persetujuan *Draft → Menunggu Review → Disetujui* oleh Kepala Sekolah (dokumen disetujui terkunci hingga dikembalikan ke draft), tautan opsional Modul Ajar pada Jurnal Mengajar, dan penghubungan otomatis Prosem disetujui ke Dasbor Progres.
- **Bank Soal & Kisi-Kisi:** Pengelolaan butir soal (**Pilihan Ganda** dan **Uraian**) dengan 3 tingkat kesulitan (**Mudah**, **Sedang**, **Sulit**) serta tautan Tujuan Pembelajaran (pilih cepat dari CP/ATP guru atau ketik manual) di `/bank-soal`, dilengkapi penyusun **Kisi-Kisi** otomatis dengan ringkasan sebaran per Tujuan Pembelajaran & tingkat kesulitan serta ekspor **PDF** dan **Excel**. Guru hanya mengelola soal miliknya sendiri; Kepala Sekolah hanya membaca dan mengekspor; Siswa dan Admin tidak memiliki akses.
- **Tugas Online (Guru & Siswa):** Guru menyusun dan menerbitkan tugas berisi soal Pilihan Ganda dan/atau Uraian (diambil dari Bank Soal maupun ditulis langsung) dengan jadwal buka & tenggat di `/tugas`, menilai soal Uraian (Pilihan Ganda dinilai otomatis di server), mengirim nilai ke kolom `nilai_awal` asesmen terhubung dengan pengaman konfirmasi timpa, lalu menerbitkan hasil di `/tugas/$tugasId/pengerjaan`. Siswa (login memakai **NISN**) mengerjakan tugas terbit kelasnya di `/tugas-saya` dalam tampilan ramah HP **satu soal per layar** dengan simpan draft otomatis & manual serta pengumpulan 1 kali sebelum tenggat server; kunci jawaban dan nilai tidak pernah dikirim ke siswa sebelum hasil diterbitkan guru. Wali Kelas, Kepala Sekolah, dan Admin hanya membaca sesuai cakupan.
- **Analisis Butir Soal, Remedial & Pengayaan:** Evaluasi kualitas tiap nomor soal di `/analisis-soal` dari dua sumber: **Asesmen Nilai** (impor butir dari Kisi-Kisi atau atur manual, lalu input skor per butir siswa) maupun langsung dari hasil **Tugas Online** (mengambil skor `jawaban_siswa` pada pengerjaan terkumpul & dinilai tanpa mengubah tabel database). Perhitungan **Tingkat Kesukaran (Indeks P)** dan **Daya Pembeda (Indeks D)** mengikuti **Standar Arikunto** di server tanpa mengubah rumus nilai akhir. Dilengkapi daftar siswa **Remedial** (mengikuti Batas Ketuntasan) dan **Pengayaan** (mengikuti **Ambang Nilai Pengayaan** di `/pengaturan/penilaian`). Guru hanya mengelola miliknya; Kepala Sekolah dan Admin hanya membaca; Siswa tidak memiliki akses.
- **Supervisi Digital Kepala Sekolah:** Halaman `/supervisi` untuk memantau kelengkapan administrasi per guru (status perangkat ajar: belum ada, draft, menunggu review, disetujui; ditambah jurnal, presensi, dan nilai pada periode semester atau bulan terpilih tanpa skor kinerja guru), meninjau dan menyetujui/mengembalikan perangkat ajar dengan riwayat catatan supervisi (`catatan_supervisi`) yang terbaca oleh Guru, serta mengekspor laporan supervisi ke **PDF** dan **Excel** (`/api/ekspor/supervisi`). Dasbor Kepala Sekolah menampilkan ringkasan dokumen menunggu review beserta tautan langsung ke antrean. Hanya Kepala Sekolah yang berwenang menyetujui/mengembalikan; Admin hanya membaca dan mengekspor; Guru dan Siswa ditolak di server.

---

## Teknologi Utama

- **Aplikasi Full-Stack:** React 19, TypeScript, TanStack Start, TanStack Router, TanStack Query, TanStack Form, TanStack Table, TanStack Store, TanStack Charts
- **Tampilan:** Tailwind CSS v4 + DaisyUI v5 (mendukung mode terang dan gelap, responsif HP dan desktop)
- **Server & Validasi:** Hono + Zod
- **Database, Penyimpanan File & Autentikasi:** PostgreSQL (Supabase) + Drizzle ORM + Better Auth + penyimpanan file opsional Supabase Storage / Cloudflare R2 (`process.env`)
- **Ekspor Laporan:** `jspdf` + `jspdf-autotable` (PDF) dan `exceljs` (Excel)

---

## Cara Menjalankan di Komputer Lokal

### 1. Persiapan Awal
Pastikan komputer Anda sudah terpasang **Node.js versi 22** (atau terbaru yang kompatibel) dan memiliki proyek database PostgreSQL di **Supabase**.

### 2. Unduh Kode & Pasang Pustaka
```bash
git clone https://github.com/laodeaksar/administrasi.git
cd administrasi
npm install
```

### 3. Buat dan Isi File `.env`
Salin contoh file `.env.example` menjadi `.env`:
```bash
cp .env.example .env
```

Lalu buka file `.env` dan isi nilainya:

| Variabel | Wajib? | Penjelasan Sederhana |
| --- | :---: | --- |
| `DATABASE_URL` | Ya | Alamat koneksi database PostgreSQL dari Supabase. Untuk koneksi harian & Vercel gunakan **Transaction Pooler (port 6543)**. |
| `BETTER_AUTH_SECRET` | Ya | Kunci rahasia acak (minimal 32 karakter) untuk mengamankan sesi login. Bisa dibuat lewat perintah `openssl rand -hex 32`. |
| `BETTER_AUTH_URL` | Ya | Alamat website aplikasi. Untuk lokal isi `http://localhost:3000`. |
| `SEED_ADMIN_NAME` | Saat seed | Nama lengkap akun Admin pertama (contoh: `Admin Sekolah`). |
| `SEED_ADMIN_EMAIL` | Saat seed | Email untuk login Admin pertama. |
| `SEED_ADMIN_PASSWORD` | Saat seed | Kata sandi awal Admin pertama (wajib minimal 8 karakter, ada huruf besar, huruf kecil, angka, dan simbol). |
| `STORAGE_PROVIDER` | Opsional | Penyedia unggah file Bank Materi Ajar: `supabase`, `r2`, atau kosongkan untuk mode tautan online saja. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Opsional | Diisi jika memakai `STORAGE_PROVIDER=supabase` (bucket bawaan: `materi-ajar`). |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Opsional | Diisi jika memakai `STORAGE_PROVIDER=r2`. |

> **Penting:** Jangan pernah mengunggah (*commit*) file `.env` ke GitHub atau membagikan isinya di chat. File `.env` sudah masuk daftar pengecualian di `.gitignore`.

### 4. Buat Tabel Database (Migrasi)
Jalankan perintah berikut sekali untuk membentuk seluruh tabel di database Supabase:
```bash
npm run db:migrate
```
*(Jika terjadi kendala saat migrasi memakai port 6543, jalankan migrasi memakai alamat **Direct Connection** / port 5432 atau **Session Pooler** dari Supabase, lalu kembalikan ke **Transaction Pooler** port 6543 untuk menjalankan aplikasi.)*

### 5. Buat Akun Admin Pertama (Seed)
Jalankan skrip seed untuk membuat akun Admin pertama sekaligus baris awal pengaturan sekolah:
```bash
npm run db:seed
```
- Skrip ini aman dijalankan lebih dari sekali (*idempoten*): jika akun Admin sudah ada, skrip tidak akan membuat akun ganda.
- Saat login pertama kali di `/masuk` menggunakan email dan kata sandi dari `SEED_ADMIN_*`, sistem akan **langsung meminta Admin mengganti kata sandi** demi keamanan.

### 6. Jalankan Aplikasi
```bash
npm run dev
```
Buka browser lalu kunjungi `http://localhost:3000`.

### Perintah Bantuan Lainnya
- `npm run build` — memeriksa TypeScript dan membangun berkas produksi (*production build*)
- `npm run typecheck` — memeriksa kecocokan tipe TypeScript tanpa menghasilkan berkas build
- `npm run lint` — memeriksa kualitas dan potensi kesalahan kode dengan Oxlint
- `npm run format:check` — memeriksa kerapian format kode dengan Oxfmt

### Dokumentasi Pemeriksaan Keamanan
- **[Daftar Periksa Verifikasi Hak Akses Peran API](docs/checklist-verifikasi-hak-akses-api.md)** — matriks lengkap verifikasi validasi peran di server (*Admin*, *Kepala Sekolah*, *Guru*, *Wali Kelas*, *Siswa*) dan skenario isolasi kepemilikan data untuk seluruh **134 *endpoint* API pada 20 kelompok modul** (MVP, Bagian 1, Bagian 2 Tahap A–E, dan Bagian 3 Tugas Online Tahap A–E).

---

## Panduan Persiapan Penayangan ke Vercel & Supabase

Bagian ini berisi panduan langkah demi langkah untuk menayangkan aplikasi ke internet memakai **Vercel** (server web) dan **Supabase** (database).

### 1. Pilih Wilayah (*Region*) Server dan Database yang Berdekatan
Agar aplikasi terasa cepat saat dibuka dari Indonesia, pastikan lokasi server Vercel dan database Supabase berada di wilayah yang sama:
- **Supabase:** saat membuat proyek baru, pilih wilayah **Southeast Asia (Singapore) — `ap-southeast-1`**.
- **Vercel:** di pengaturan proyek (**Settings → Functions → Function Region**), pilih **Singapore (`sin1`)**.

### 2. Ambil Alamat Koneksi Database Supabase untuk Serverless (*Pooled*)
Vercel bekerja dengan sistem *serverless* (server menyala otomatis saat ada pengunjung dan mati saat sepi). Karena itu, koneksi ke database wajib memakai **Transaction Pooler**:
1. Buka dasbor proyek Anda di **Supabase**.
2. Klik tombol **Connect** di bagian atas (atau masuk ke **Project Settings → Database**).
3. Pada bagian **Connection string**, pilih tipe **URI** dan metode **Transaction pooler** (gunakan alamat dengan **port `6543`**, bukan port `5432`).
4. Formatnya kurang lebih seperti ini:
   ```text
   postgresql://postgres.[kode-proyek]:[kata-sandi-db]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres
   ```
5. Kode aplikasi di `src/server/db/client.ts` sudah menyiapkan pengaturan `prepare: false`, koneksi SSL otomatis, dan batas koneksi singkat agar bekerja stabil dengan Transaction Pooler Supabase.

### 3. Daftar Variabel Lingkungan (*Environment Variables*) di Vercel
Siapkan 6 pengaturan wajib berikut (ditambah variabel penyimpanan file opsional bila ingin mengaktifkan unggah file di Bank Materi) di menu **Settings → Environment Variables** pada proyek Vercel Anda (centang **Production**):

| Nama Variabel | Nilai yang Diisi |
| --- | --- |
| `DATABASE_URL` | Alamat **Transaction Pooler (port 6543)** dari Supabase |
| `BETTER_AUTH_SECRET` | Teks acak rahasia minimal 32 karakter (buat baru khusus produksi, jangan samakan dengan lokal) |
| `BETTER_AUTH_URL` | Alamat website Vercel Anda, misalnya `https://kasiaar-sekolah.vercel.app` (tanpa garis miring di akhir) |
| `SEED_ADMIN_NAME` | Nama Admin pertama *(opsional setelah akun Admin selesai dibuat)* |
| `SEED_ADMIN_EMAIL` | Email Admin pertama *(opsional setelah akun Admin selesai dibuat)* |
| `SEED_ADMIN_PASSWORD` | Kata sandi awal Admin pertama *(opsional setelah akun Admin selesai dibuat)* |
| `STORAGE_PROVIDER` | Opsional: `supabase` atau `r2` *(kosongkan jika hanya memakai tautan online di Bank Materi)* |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | Opsional: diisi bila `STORAGE_PROVIDER=supabase` |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Opsional: diisi bila `STORAGE_PROVIDER=r2` |

> **Catatan Keamanan:** Saat server menyala pertama kali dan database sudah terhubung, aplikasi otomatis memeriksa migrasi dan membuat akun Admin pertama jika belum ada dan `SEED_ADMIN_*` terisi. Setelah Anda berhasil login sebagai Admin dan mengganti kata sandi, **disarankan menghapus** ketiga variabel `SEED_ADMIN_*` dari Vercel. Jangan pernah menaruh `SUPABASE_SERVICE_ROLE_KEY` atau `R2_SECRET_ACCESS_KEY` di variabel berawalan `VITE_`.

### 4. Langkah Menghubungkan GitHub ke Vercel
1. Pastikan kode terbaru sudah berada di repository GitHub `https://github.com/laodeaksar/administrasi.git` branch `main`.
2. Masuk ke [vercel.com](https://vercel.com) menggunakan akun GitHub Anda.
3. Klik **Add New → Project**, lalu pilih repository **`laodeaksar/administrasi`** dan klik **Import**.
4. Pastikan pengaturan build memakai bawaan:
   - **Build Command:** `npm run build`
   - **Branch:** `main`
5. Buka bagian **Environment Variables**, lalu masukkan semua variabel pada tabel di langkah 3.
6. Klik **Deploy** dan tunggu hingga proses selesai.
7. Setelah alamat website (misalnya `https://administrasi-xxx.vercel.app`) muncul:
   - Pastikan nilai `BETTER_AUTH_URL` di Vercel **sama persis** dengan alamat website tersebut (termasuk `https://`), lalu lakukan **Redeploy** satu kali jika tadi sempat memakai URL sementara.
   - Atur **Function Region** ke **Singapore (`sin1`)** di **Settings → Functions** lalu Redeploy bila sebelumnya masih di wilayah default.
8. Buka alamat website Anda, periksa `/api/kesehatan` untuk memastikan database tersambung (`"ok": true`), lalu login sebagai Admin di `/masuk` dan segera ganti kata sandi.

### 5. Pengingat Batas Paket Gratis (*Free Tier*) Database, Penyimpanan File & Hosting
Untuk penggunaan satu sekolah dengan perkiraan **sekitar 20 pengguna aktif (sudah termasuk siswa)**, seluruh layanan paket gratis yang digunakan **masih mencukupi**, namun perlu lebih diperhatikan setelah penambahan **Bagian 3 — Tugas Online (Tahap A–E)** karena siswa kini ikut menyimpan data pengerjaan dan jawaban secara rutin:
- **Supabase Database (PostgreSQL Free Tier):**
  - **Jeda otomatis (*auto-pause*):** proyek database gratis akan otomatis dihentikan sementara jika **tidak ada aktivitas sama sekali selama 7 hari berturut-turut** (misalnya saat libur panjang sekolah). Database bisa diaktifkan kembali kapan saja lewat tombol *Restore/Resume* di dasbor Supabase, tanpa kehilangan data.
  - **Kapasitas database (500 MB) & pertumbuhan baris jawaban siswa:** seluruh **28 tabel** aplikasi kini mencakup 4 tabel Tugas Online (`tugas`, `soal_tugas`, `pengerjaan_tugas`, `jawaban_siswa`). Setiap satu tugas dengan 20 soal yang dikerjakan 30 siswa menghasilkan sekitar **600 baris jawaban** di tabel `jawaban_siswa` (ditambah indeks & teks jawaban uraian hingga maks. 10.000 karakter). Untuk ~20 pengguna aktif atau satu sekolah kecil, batas **500 MB** masih aman untuk beberapa tahun ajaran, namun jika jumlah siswa bertambah banyak atau tugas uraian panjang sangat sering diberikan, pantau penggunaan ruang secara berkala di dasbor **Supabase → Project Settings → Usage** dan arsipkan/ekspor nilai tahun ajaran lama bila mendekati 75–80%.
  - **Batas proyek gratis:** maksimal 2 proyek aktif pada satu akun gratis Supabase.
- **Penyimpanan File Bank Materi Ajar & Lampiran Perangkat Ajar *(opsional, dikendalikan Admin di `/pengaturan/unggah-file`)*:**
  - **Mode Tautan Online & Form Digital (bawaan, tanpa kuota):** menyusun CP/ATP, Modul Ajar, Prota, Prosem, Bank Soal, serta menyimpan tautan Google Drive/Docs/YouTube di Bank Materi tidak memakan kuota penyimpanan file maupun trafik unduhan sama sekali.
  - **Supabase Storage (Free Tier):** kapasitas penyimpanan **1 GB** dan kuota unduhan (*egress*) sekitar **2 GB/bulan**. Karena kuota ini dipakai bersama untuk **Bank Materi Ajar** dan **lampiran opsional Perangkat Ajar**, Admin dapat menekan pemakaian ruang lewat `/pengaturan/unggah-file` (misalnya menurunkan batas ukuran maksimal dari 4 MB menjadi 1–2 MB, membatasi jenis file ke PDF saja, atau mematikan unggah baru sementara file lama tetap bisa diunduh). Bila proyek Supabase dijeda setelah 7 hari tanpa aktivitas, akses unduhan file juga ikut tertunda sampai proyek di-*Resume*.
  - **Cloudflare R2 (Free Tier):** kapasitas **10 GB/bulan**, **0 biaya transfer/unduhan (*egress* gratis tanpa batas)**, serta **1 juta operasi tulis (Class A)** dan **10 juta operasi baca (Class B) per bulan** — sangat direkomendasikan bila guru sering mengunggah lampiran Modul Ajar dan materi berformat PDF/PPT. *(Catatan: aktivasi Cloudflare R2 umumnya meminta verifikasi metode pembayaran, meski tetap Rp0 selama pemakaian di dalam kuota gratis.)*
- **Vercel Hobby (Gratis):**
  - Ditujukan untuk penggunaan pribadi/non-komersial dengan kuota transfer data (*bandwidth*) dan pemanggilan fungsi server bulanan yang cukup longgar untuk ~20 pengguna. Unggahan file melalui *serverless function* Vercel memiliki batas payload per permintaan sekitar **4,5 MB**, sehingga batas maksimal aplikasi **4 MB per file** (dan bisa diperkecil Admin hingga 1 MB) menjaga proses unggah tetap aman.
- Selalu periksa halaman harga resmi terbaru di [vercel.com/pricing](https://vercel.com/pricing), [supabase.com/pricing](https://supabase.com/pricing), dan [developers.cloudflare.com/r2/pricing](https://developers.cloudflare.com/r2/pricing) karena ketentuan paket gratis dapat berubah sewaktu-waktu.
