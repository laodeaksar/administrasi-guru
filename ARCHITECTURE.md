# ARCHITECTURE: Kasiaar — Aplikasi Web Administrasi Guru

*Dokumen ini menjelaskan susunan teknis aplikasi **Kasiaar**. Sumber kebenaran fitur ada di `PRD.md`. Jika ada yang bertentangan, ikuti `PRD.md`. Bagian bertanda `[...]` belum diputuskan: jangan mengarang, tanyakan ke Project Owner.*

## 1. Gambaran Umum

Aplikasi web satu proyek yang terdiri dari tampilan (frontend), API (backend), dan database. Perkiraan pengguna sekitar 20 orang (termasuk siswa), jadi arsitektur sengaja dibuat sederhana dan bisa berjalan di layanan gratis.

```
Browser (HP / laptop)
   │
   ▼
TanStack Start (Router SSR + Redact)  ──►  Hono API  ──►  Drizzle  ──►  PostgreSQL (Supabase)
   │                                          │
   └── Better Auth (login & sesi) ◄───────────┘
```

> **Hono berjalan di dalam TanStack Start.** Frontend dan API berada dalam satu proyek dan satu deployment di Vercel. Cara pemasangan teknisnya ditentukan AI Builder, dengan syarat tidak ada server terpisah.

## 2. Tech-Stack

| Lapisan | Teknologi |
| --- | --- |
| Dasar aplikasi | TanStack Start + TanStack Redact |
| Routing dan SSR | TanStack Router (mode SSR) + TanStack React Router SSR Query |
| Data dari server | TanStack React Query |
| Form | TanStack React Form |
| Tabel | TanStack React Table |
| State bersama | TanStack React Store |
| Grafik | TanStack Charts |
| API | Hono |
| Validasi | Zod + @hono/zod-validator |
| Akses database | Drizzle |
| Database | PostgreSQL (Supabase, free tier) |
| Login | Better Auth |
| Tampilan | Tailwind CSS + DaisyUI |
| Ikon | Lucide |
| Ekspor dokumen | jsPDF + jspdf-autotable & ExcelJS |
| Penyimpanan file *(opsional)* | Supabase Storage atau Cloudflare R2 (free tier, via `process.env`) |
| Hosting | Vercel (free tier) |

Aturan: tidak ada layanan berbayar tanpa persetujuan Project Owner.

## 3. Lapisan Aplikasi

### 3.1 Frontend
- Halaman dirender di server (SSR) lalu dilanjutkan di browser.
- Data diambil lewat React Query. Data awal halaman disiapkan di server lewat integrasi Router SSR Query.
- Form memakai React Form, tabel memakai React Table (dibungkus komponen Data table).
- Seluruh UI memakai komponen reusable (lihat bagian 7), bukan versi tersendiri di tiap halaman.

### 3.2 Backend (API)
- Hono menyediakan endpoint untuk semua operasi data.
- Setiap endpoint memeriksa: (1) apakah pengguna sudah login, (2) apakah perannya berhak, (3) apakah data yang diminta miliknya (misalnya guru hanya data kelas yang ia ampu).
- Setiap data masuk divalidasi dengan Zod sebelum diproses.
- Pembatasan akses **wajib** dilakukan di server. Menyembunyikan menu di layar saja tidak cukup.

### 3.3 Database
- PostgreSQL dengan Drizzle sebagai penghubung (ORM).
- Perubahan struktur tabel dilakukan lewat migrasi Drizzle, bukan diubah manual.
- Supabase hanya dipakai sebagai tempat PostgreSQL, **bukan** Supabase Auth.

## 4. Autentikasi dan Hak Akses

- Login ditangani **Better Auth**.
- Tabel `users` pada ERD **digabung** dengan tabel pengguna Better Auth. Hanya ada satu sistem akun. NIP dan peran menjadi kolom tambahan di tabel itu. Kata sandi dikelola Better Auth.
- **Tidak ada pendaftaran mandiri.** Akun Guru dan Siswa dibuat oleh Admin. Kata sandi dibuat lewat fitur **Generate** di sisi server (acak, memenuhi aturan kata sandi), ditampilkan ke Admin satu kali melalui `GeneratedPasswordModal` dengan tombol Salin, lalu disimpan terenkripsi lewat Better Auth. Reset kata sandi dilakukan Admin dengan generate ulang.
- Peran akun: admin, kepala_sekolah, guru, dan **siswa**. Admin dan Kepala Sekolah adalah dua peran terpisah.
- **Ganti kata sandi:** semua pengguna boleh mengganti kata sandi sendiri melalui **modal global Ganti Kata Sandi** (`ChangePasswordModal`) yang dapat dibuka dari dropdown profil di bilah samping, halaman `/pengaturan/akun`, maupun rute kompatibilitas `/ganti-kata-sandi`. Kata sandi hasil generate **wajib diganti saat login pertama**, juga setelah generate ulang dan untuk akun Admin dari seed. Statusnya (`mustChangePassword`) disimpan sebagai kolom tambahan di tabel pengguna Better Auth dan diteruskan melalui session di router context.
- **Login:** staf (guru, kepala sekolah, admin) memakai email dan kata sandi. Siswa memakai **NISN** dan kata sandi. Halaman `/masuk` memakai satu kolom isian **Email atau NISN**, dan akun siswa dihubungkan ke tabel `siswa` lewat NISN dengan tetap memakai Better Auth.
- Akun Admin **pertama** dibuat lewat **seed** (skrip sekali jalan yang mengisi data awal). Setelah itu, akun Admin lain dan Kepala Sekolah dibuat oleh Admin. Email dan kata sandi awal untuk seed diambil dari pengaturan lingkungan, bukan ditulis di kode, dan kata sandinya harus memenuhi aturan kata sandi.
- **Wali Kelas** bukan peran akun. Statusnya ditentukan dari kolom wali kelas di tabel `kelas`.

### Matriks Hak Akses

| Peran | Hak |
| --- | --- |
| Guru | Mengelola jurnal, presensi, target pertemuan per semester, perangkat ajar (CP/ATP, Modul Ajar, Prota & Prosem), bank soal & kisi-kisi (`/bank-soal`), **tugas online & penilaiannya (`/tugas`, `/tugas/$tugasId/pengerjaan`)**, analisis butir soal & daftar remedial/pengayaan (`/analisis-soal`), dan nilai untuk kelas dan mata pelajaran yang ia ampu; membuat, mengubah, dan menghapus catatan sikap & konseling buatannya sendiri untuk siswa di kelas yang ia ampu; melihat kalender akademik (`/kalender-akademik`); melihat bank materi ajar serta mengelola materi miliknya sendiri |
| Wali Kelas | Guru, ditambah **hanya membaca** rekap lintas mata pelajaran, **hasil pengerjaan tugas online lintas mapel**, serta seluruh catatan sikap & konseling siswa di kelas perwaliannya |
| Kepala Sekolah | **Hanya membaca** semua data, memantau kelengkapan administrasi dan progres ketercapaian materi guru, membaca seluruh catatan sikap & konseling, kalender akademik, bank materi ajar, bank soal & kisi-kisi (termasuk ekspor kisi-kisi), **tugas online & hasil pengerjaannya (`/tugas`, `/tugas/$tugasId/pengerjaan`)**, serta analisis butir soal & daftar remedial/pengayaan; menjadi satu-satunya peninjau (*reviewer*) pada `/perangkat-ajar` dan `/supervisi` yang menyetujui atau mengembalikan perangkat ajar guru ke draft beserta riwayat catatan supervisi, serta mengekspor laporan supervisi PDF/Excel |
| Admin | Mengelola data dasar, kalender akademik (`/pengaturan/kalender-akademik`), membuat akun Guru dan Siswa, serta men-generate kata sandinya. Boleh juga **melihat** jurnal, presensi, nilai, **tugas online & hasil pengerjaannya (`/tugas`, `/tugas/$tugasId/pengerjaan` — baca-saja)**, analisis butir soal & daftar remedial/pengayaan, kalender akademik, serta **membaca dan mengekspor** ringkasan supervisi di `/supervisi` (tidak dapat menyetujui/mengembalikan perangkat ajar). **Tidak** memiliki akses ke catatan sikap & konseling, bank materi ajar, rincian perangkat ajar, maupun bank soal & kisi-kisi. |
| Siswa | Membaca nilai dan absensi miliknya sendiri, kalender akademik (`/kalender-akademik`), **hanya membaca** bank materi ajar (`/bank-materi`), serta **mengerjakan, mengumpulkan, dan melihat hasil penilaian & kunci jawaban (setelah diterbitkan guru)** untuk tugas online yang sudah diterbitkan di kelasnya melalui `/tugas-saya` dan `/tugas-saya/$tugasId` (tugas *draft* tidak pernah terlihat; kunci jawaban dan nilai hanya dikirim setelah guru menerbitkan hasil). **Tidak** memiliki akses ke catatan sikap & konseling, perangkat ajar, bank soal & kisi-kisi, analisis butir soal, supervisi digital, maupun pengelolaan `/tugas`. |

## 5. Alur Data dan Routing

### 5.1 Router Context
Data bersama disediakan sekali di akar aplikasi lewat `createRootRouteWithContext`:
- **Session**: siapa yang login dan perannya.
- **queryClient**: pengelola data React Query.

Session diambil satu kali saat halaman dibuka lalu diteruskan lewat context. Jangan mengambil ulang di tiap halaman.

### 5.2 Penjagaan Halaman
- Belum login → arahkan ke halaman Masuk.
- Peran tidak berhak → tampilkan halaman tanpa akses.
- Status wajib ganti kata sandi aktif → arahkan ke `/dasbor` dan buka **modal global Ganti Kata Sandi** secara terkunci (tidak bisa ditutup) sampai pengguna menyelesaikan penggantian. Rute `/ganti-kata-sandi` berfungsi sebagai pengalihan kompatibilitas yang membuka modal tersebut. Status ini dibawa lewat session di context.
- Menu dan tombol membaca peran dari context agar sesuai peran.

### 5.3 Status Halaman di URL
- Pencarian, urutan, nomor halaman, dan filter disimpan di URL (search params).
- Setiap halaman yang punya pencarian, filter, atau pembagian halaman memakai `validateSearch` dengan Zod.
- Nilai tidak valid diganti nilai bawaan, bukan error.

### 5.4 Alur Simpan Data
1. Pengguna mengisi form lalu menekan Simpan.
2. Data divalidasi di layar, lalu dikirim ke API dan divalidasi lagi di server dengan Zod.
3. Jika berhasil: tampil toast berhasil, data React Query yang terkait diperbarui, lalu pengguna kembali ke **halaman sebelumnya** dengan pencarian, filter, dan nomor halaman yang sama.
4. Jika gagal: tetap di form, tampil toast gagal, isian tidak dihapus.
5. Pengecualian: setelah Ganti Kata Sandi yang wajib saat login pertama, modal ditutup dan pengguna langsung memakai Dashboard.

### 5.5 React Query sebagai Jembatan Data

- **Pintu tunggal data:** semua komunikasi antara layar dan API lewat TanStack React Query. *Query* dipakai untuk **membaca** data, *mutation* untuk **menyimpan, mengubah, dan menghapus** data.
- **Tanpa panggilan langsung:** komponen dan halaman tidak memanggil API sendiri. Semuanya lewat query dan mutation yang ditulis di folder `queries/` milik fitur itu.
- **Kunci query (query key):** disusun dari nama fitur, jenis data, dan parameter (termasuk pencarian, urutan, halaman, dan filter dari URL), ditulis sekali per fitur. Tujuannya agar data yang berbeda tidak saling menimpa.
- **Data awal di server (SSR):** data halaman disiapkan di server lewat queryClient dari router context, sehingga halaman langsung tampil berisi data.
- **Mutation berhasil:** (1) segarkan query yang terkait, (2) tampilkan toast berhasil, (3) kembali ke halaman sebelumnya sesuai aturan setelah Simpan.
- **Mutation gagal:** tampilkan toast gagal, tetap di form, isian tidak dihapus.
- **Status tampilan:** sedang memuat → Loading state (skeleton). Data kosong → Empty state. Saat mutation berjalan → tombol Simpan dinonaktifkan agar tidak terkirim dua kali.
- **Error akses:** jawaban server "belum login" mengarahkan ke `/masuk`. Jawaban "tidak berhak" menampilkan halaman tanpa akses.

### 5.6 Routes Pengaturan

Nilai yang bisa berbeda antar sekolah disimpan sebagai pengaturan di database, bukan ditulis tetap di kode.

| Route | Pengguna | Isi |
| --- | --- | --- |
| `/pengaturan` | Semua peran | Menu pengaturan. Hanya menampilkan menu yang boleh dibuka oleh perannya |
| `/pengaturan/akun` | Semua peran | Profil (nama, email atau NISN, NIP untuk staf, peran; hanya dibaca), tombol **Ganti Kata Sandi** (membuka modal global), dan Theme toggle |
| `/pengaturan/sekolah` | Admin | Nama sekolah, jenjang pendidikan, dan pola hari masuk sekolah (5 hari Senin–Jumat atau 6 hari Senin–Sabtu) |
| `/pengaturan/tahun-ajaran` | Admin | Tambah, ubah, hapus tahun ajaran dan semester, serta tandai satu yang **aktif** (hanya boleh satu) |
| `/pengaturan/penilaian` | Admin | Rentang nilai (terendah dan tertinggi), batas ketuntasan, ambang nilai pengayaan (opsional, kosong bawaan), dan aturan nilai remedial (menggantikan nilai awal, atau dibatasi nilai maksimal) |
| `/pengaturan/presensi` | Admin | Apakah status Sakit dihitung hadir, dan apakah status Izin dihitung hadir |
| `/pengaturan/pengguna` | Admin | Daftar akun, membuat akun (Guru, Siswa, Kepala Sekolah, Admin), generate dan generate ulang kata sandi |
| `/pengaturan/kalender-akademik` | Admin | Kelola daftar hari libur nasional, libur sekolah, dan kegiatan non-belajar per tahun ajaran |
| `/pengaturan/unggah-file` | Admin | Aktif/nonaktif unggah file baru, pilihan penyedia server (Otomatis / Supabase / R2), batas ukuran (1–4 MB), dan jenis format file yang diizinkan (seragam untuk Bank Materi & Perangkat Ajar) |
| `/pengaturan/kategori-penilaian` | Guru (termasuk Wali Kelas) | Kelola kategori penilaian dan bobot persen untuk tiap kelas dan mata pelajaran yang diampu. Total bobot wajib 100 persen |

- Wali Kelas memakai menu yang sama dengan Guru. Kepala Sekolah dan Siswa hanya melihat `/pengaturan/akun`.
- Route yang bukan hak pengguna menampilkan halaman tanpa akses. Server juga memeriksa peran di setiap endpoint pengaturan.
- Pengaturan Admin disimpan di tabel `pengaturan_sekolah` (satu baris). Tahun ajaran memakai tabel `tahun_ajaran`.
- **Tidak ada nilai bawaan.** Rentang nilai, batas ketuntasan, aturan remedial, dan aturan Sakit/Izin dikosongkan sampai Admin mengisinya. Fitur yang bergantung pada pengaturan itu menampilkan empty state dengan tautan ke halaman pengaturan yang tepat.
- Fitur Guru tidak bisa dipakai sebelum ada tahun ajaran yang aktif.

## 6. Model Data

Daftar lengkap tabel dan hubungan ada di `PRD.md` bagian 6. Ringkasan prinsipnya:

- `pengampu_mapel` adalah pusat relasi (guru + kelas + mata pelajaran + tahun ajaran), sekaligus menyimpan kolom opsional `target_pertemuan` sebagai target manual cadangan untuk progres ketercapaian materi per semester (target utama diambil otomatis di server dari dokumen `perangkat_ajar` bertipe `prosem` yang berstatus `disetujui`). Jadwal, jurnal, dan kategori penilaian merujuk ke sini.
- `siswa` dan `kelas` dipisah lewat `anggota_kelas` agar arsip nilai dan absensi tahun lalu tetap utuh saat kenaikan kelas.
- `presensi_siswa` menempel pada `jurnal_mengajar` dan menyimpan keterangan opsional untuk status **Sakit** atau **Izin** (diisi lewat `AttendanceNoteModal` maksimal 250 karakter, otomatis dikosongkan bila kembali ke Hadir/Alpa). Khusus tanggal pertemuan melewati hari ini, bagian **3. Presensi Siswa** disembunyikan di `/jurnal-mengajar/catat` (menampilkan banner info dan tombol **Simpan Jurnal**), dan `server/modules/journal/service` menyimpan jurnal saja tanpa menyentuh atau menghapus data presensi lama serta menolak kiriman presensi baru untuk tanggal mendatang (`FUTURE_ATTENDANCE_NOT_ALLOWED`).
- Rantai nilai: `pengampu_mapel` → `kategori_penilaian` → `asesmen` → `nilai_siswa`.
- Bobot semua `kategori_penilaian` dalam satu penugasan mengajar harus berjumlah 100 persen.
- Presensi pada tanggal yang sama diperbarui, bukan digandakan.
- `kalender_akademik` menyimpan hari libur nasional, libur sekolah, dan kegiatan non-belajar per tahun ajaran; hari efektif semester (mengikuti `pengaturan_sekolah.hari_masuk_per_minggu`: bawaan 5 hari Senin–Jumat atau 6 hari Senin–Sabtu) dihitung di server dengan pengurangan hanya untuk `libur_nasional` dan `libur_sekolah`, dan dipakai otomatis sebagai acuan alokasi waktu pada Prota & Prosem, validasi hari di Jadwal Mengajar, serta **pemblokiran pencatatan jurnal baru pada hari libur/akhir pekan** di `server/modules/journal/service` (HTTP `400`, selaras dengan form `/jurnal-mengajar/catat` yang menyembunyikan bagian 2, 3, dan tombol Simpan untuk entri baru sambil tetap mengizinkan edit jurnal lama pada tanggal libur yang sama; *Kegiatan Non-Belajar* tidak memblokir).
- `catatan_sikap` menyimpan catatan positif, pelanggaran, dan konseling per siswa & tahun ajaran oleh guru pencatat.
- `materi_ajar` menyimpan materi berbasis tautan online (`tautan`) maupun metadata unggah file (`file`) ke Supabase Storage / Cloudflare R2.
- `perangkat_ajar` menyimpan dokumen perencanaan pembelajaran per `pengampu_mapel` (jenis `cp_atp`, `modul_ajar`, `prota`, `prosem`, `lkpd`; isi terstruktur fleksibel `jsonb`; lampiran file opsional; status `draft` / `menunggu_review` / `disetujui`; catatan & informasi review Kepala Sekolah). Kolom `jurnal_mengajar.perangkat_ajar_id` terhubung opsional ke `perangkat_ajar.id` (`ON DELETE SET NULL`).
- `butir_soal`, `kisi_kisi`, dan `butir_kisi_kisi` menyimpan koleksi butir soal (Pilihan Ganda & Uraian; Mudah/Sedang/Sulit; tautan opsional ke dokumen CP/ATP `perangkat_ajar_id` atau TP manual) serta dokumen kisi-kisi per `pengampu_mapel` lengkap dengan nomor urut, indikator opsional, dan bobot skor.
- `butir_analisis_asesmen` dan `hasil_butir_siswa` menyimpan daftar nomor soal/skor maksimal serta skor per butir tiap siswa untuk perhitungan **Tingkat Kesukaran (P)** dan **Daya Pembeda (D)** (Standar Arikunto) di server, terpisah dari `nilai_siswa`. Kolom opsional `pengaturan_sekolah.batas_pengayaan` (tanpa nilai bawaan) menentukan daftar siswa **Pengayaan**.
- `catatan_supervisi` menyimpan riwayat kronologis persetujuan (`disetujui`) dan pengembalian ke draft (`dikembalikan`) perangkat ajar oleh Kepala Sekolah beserta catatan revisinya (tanpa skor kinerja guru), sehingga guru dan Kepala Sekolah dapat menelusuri setiap catatan perbaikan.
- `tugas`, `soal_tugas`, `pengerjaan_tugas`, dan `jawaban_siswa` menyimpan fitur **Tugas Online**: `tugas` menempel pada `pengampu_mapel` (tautan opsional `asesmen_id`, status `draft`/`terbit`, waktu buka & tenggat tutup, penanda terbit hasil), `soal_tugas` menyimpan urutan soal, skor maksimal, salinan isi/opsi/kunci soal, dan tautan opsional ke `butir_soal`, `pengerjaan_tugas` unik per `(tugas_id, siswa_id)`, dan `jawaban_siswa` unik per `(pengerjaan_tugas_id, soal_tugas_id)`. Apabila `tugas` berstatus `terbit` dan sudah ada baris `pengerjaan_tugas` dengan status bukan `belum_mulai`, layanan server mengunci perubahan soal maupun penghapusan tugas.

### Tahap Pengerjaan Tabel

| Tahap | Tabel |
| --- | --- |
| MVP | users, tahun_ajaran, kelas, mata_pelajaran, siswa, anggota_kelas, pengampu_mapel, jadwal_mengajar, jurnal_mengajar, presensi_siswa, kategori_penilaian, asesmen, nilai_siswa, pengaturan_sekolah |
| Tahap 2 (Aktif) | catatan_sikap, kalender_akademik, materi_ajar (serta kolom `pengampu_mapel.target_pertemuan`) |
| Tahap 3 (Aktif — Tahap A & B) | perangkat_ajar (dipakai bersama untuk CP/ATP, Modul Ajar, Prota & Prosem; serta relasi opsional `jurnal_mengajar.perangkat_ajar_id`) |
| Tahap 3 (Aktif — Tahap C) | butir_soal, kisi_kisi, butir_kisi_kisi |
| Tahap 3 (Aktif — Tahap D) | butir_analisis_asesmen, hasil_butir_siswa (serta kolom opsional `pengaturan_sekolah.batas_pengayaan`) |
| Tahap 3 (Aktif — Tahap E) | catatan_supervisi (riwayat catatan review & supervisi perangkat ajar oleh Kepala Sekolah) |
| Tahap 4 (Aktif — Tahap A–D) | tugas, soal_tugas, pengerjaan_tugas, jawaban_siswa (Tahap D membaca langsung tabel ini untuk `/analisis-soal` & `/dasbor` tanpa mengubah tabel analisis asesmen biasa) |

Seluruh tabel MVP, Tahap 2, Tahap 3 (Tahap A–E), dan Tahap 4 (Tahap A–D) telah dikelola melalui migrasi Drizzle.

## 7. Komponen UI Reusable

Seluruh komponen berikut sudah tersedia di `src/components/` dan wajib dipakai ulang di semua halaman agar tampilan konsisten:

| Kelompok | Komponen | Perilaku |
| --- | --- | --- |
| Tata Letak | `AppShell` | Kerangka halaman terautentikasi (bilah samping desktop, laci menu HP, tajuk atas dengan mode gelap & keluar, serta pemasangan `ChangePasswordModal` global) |
| Tata Letak | `SidebarUserDropdown` | Dropdown profil di bagian bawah bilah samping: detail akun (nama, email/NISN, NIP, peran/Wali Kelas), pintasan **Pengaturan Akun** & **Ganti Kata Sandi**, sakelar geser **Mode Gelap**, dan tombol **Keluar** |
| Tata Letak | `ThemeToggle` | Pengalih tema terang atau gelap dengan dua varian: tombol (`button`) untuk tajuk atas/pengaturan dan sakelar geser (`switch`) untuk dropdown profil bilah samping |
| Kartu & Struktur | `Card` (`card-styles`) | Kartu seragam untuk seluruh panel konten dengan ukuran *padding* baku (`none`, `sm`, `md`, `lg`), tone warna tema DaisyUI, dan helper `getCardClasses` untuk kartu interaktif |
| Kartu & Struktur | `StatCard` | Kartu angka ringkasan standar (label, angka utama, ikon opsional, keterangan) |
| Kartu & Struktur | `PageHeader` + `HeaderButton` | Judul halaman, deskripsi, tombol kembali opsional, dan tombol aksi tajuk |
| Tombol & Navigasi | `Button` & `LinkButton` (`button-styles`) | Tombol aksi dan tombol tautan seragam dengan varian warna tema, ukuran, ikon, dan status loading |
| Tombol & Navigasi | `Badge` & `SubjectCodeBadge` | Lencana status mengikuti warna tema serta lencana kode mata pelajaran baku |
| Tombol & Navigasi | `Tabs` | Navigasi tab seragam di dalam halaman |
| Tabel & Data | `DataTable` & `TableRowActions` | Tabel standar (pencarian, urutan, halaman; otomatis memakai `EmptyState` & `LoadingState`) beserta tombol aksi baris seragam |
| Tabel & Data | `EmptyState` & `LoadingState` | Ikon & pesan saat data kosong serta kerangka abu-abu (*skeleton*) saat memuat |
| Dialog & Umpan Balik | `Modal` | HP: dari bawah (*bottom sheet*). Desktop: di tengah |
| Dialog & Umpan Balik | `ConfirmDialog` (`use-confirm`) | Berbasis `Modal`, selalu di tengah. Ikon, warna, teks menyesuaikan kondisi (hapus, peringatan, konfirmasi biasa) |
| Dialog & Umpan Balik | `GeneratedPasswordModal` | Menampilkan kata sandi hasil generate oleh Admin **satu kali** lengkap dengan tombol Salin |
| Dialog & Umpan Balik | `Toast` | HP: tengah atas. Desktop: pojok kanan atas |
| Dialog & Umpan Balik | `RootError` | Tampilan kartu pemulihan aman saat terjadi galat tak terduga |
| Input & Formulir | `Input`, `Select`, `SearchInput` | Kolom input standar, pilihan dropdown, dan pencarian seragam |
| Input & Formulir | `CheckboxField`, `RadioField`, `TextareaField`, `SubmitButton`, `FormErrorAlert`, `FieldError` | Komponen formulir baku untuk kotak centang, radio, teks panjang, tombol simpan, peringatan galat form, dan galat per kolom |
| Kata Sandi | `PasswordStrengthIndicator` | Batang kekuatan: Lemah, Sedang, Kuat, warna mengikuti tema |
| Kata Sandi | `PasswordRequirementsPopover` | Syarat belum terpenuhi: ikon bulat kosong. Sudah terpenuhi: ikon bulat bercentang hijau |

### Aturan Kata Sandi
Minimal 8 karakter, huruf besar, huruf kecil, angka, dan simbol. Aturan yang sama dipakai oleh popover, indicator, dan pemeriksaan di server (Zod).

## 8. Tema Tampilan

- Dua tema DaisyUI: terang (bawaan) dan gelap (otomatis mengikuti perangkat, bisa diganti manual).
- Warna utama biru. Status: hijau, kuning, merah, biru muda.
- Pakai file `theme.css` (dilampirkan bersama dokumen ini) apa adanya. Semua warna komponen mengambil dari warna tema, bukan ditulis langsung.

## 9. Struktur Folder

Struktur di bawah mencerminkan susunan proyek yang berjalan saat ini. Jangan memindahkan file tanpa persetujuan Project Owner, dan prinsip pemisahan antar lapisannya wajib dijaga.

Prinsip: folder dikelompokkan menurut **fungsi** (halaman, fitur, komponen umum, server), dan fitur dikelompokkan menurut **bahasa bisnisnya** (jurnal, presensi, nilai), bukan menurut jenis file.

```
.
├── PRD.md, ARCHITECTURE.md, AGENTS.md
├── drizzle/                       Migrasi database (dibuat oleh Drizzle)
└── src/
    ├── routes/                    HALAMAN. Tipis: penjagaan akses, validateSearch, memanggil fitur
    │   ├── __root                 Akar aplikasi dan router context
    │   ├── masuk                  /masuk
    │   ├── ganti-kata-sandi       /ganti-kata-sandi (rute kompatibilitas → buka modal global Ganti Kata Sandi)
    │   ├── api/                   Pintu masuk Hono (/api/*)
    │   └── _app/                  Layout setelah login (menu dan penjagaan sesi)
    │       ├── dasbor
    │       ├── jadwal-mengajar
    │       ├── jurnal-mengajar
    │       ├── presensi
    │       ├── nilai
    │       ├── kelas-perwalian
    │       ├── catatan-sikap
    │       ├── kalender-akademik
    │       ├── bank-materi
    │       ├── perangkat-ajar     daftar, form CP/ATP, Modul Ajar, Prota & Prosem, serta alur review Kepala Sekolah
    │       ├── bank-soal          bank butir soal (PG & Uraian) dan penyusun kisi-kisi + ekspor PDF/Excel
    │       ├── tugas/             daftar, form, & penilaian pengerjaan Tugas Online (/tugas, /tugas/form, /tugas/$tugasId/pengerjaan — Tahap 4 aktif)
    │       ├── tugas-saya/        daftar, pengerjaan, & hasil terbit Tugas Online Siswa (/tugas-saya, /tugas-saya/$tugasId — Tahap 4 aktif)
    │       ├── analisis-soal      analisis butir soal (Indeks P & D Arikunto), daftar remedial & pengayaan
    │       ├── supervisi          supervisi digital Kepala Sekolah (kelengkapan guru, review perangkat ajar, ekspor PDF/Excel)
    │       ├── data-dasar/        kelas, siswa, mata-pelajaran, penugasan-mengajar
    │       └── pengaturan/        akun, sekolah, tahun-ajaran, penilaian,
    │                              presensi, pengguna, kalender-akademik, unggah-file, kategori-penilaian
    │
    ├── features/                  TAMPILAN per fitur (hanya sisi layar)
    │   ├── auth/                  login, modal global ganti kata sandi & store pemicunya
    │   ├── dashboard/             dasbor peran + progres ketercapaian materi + ringkasan dokumen menunggu review Kepala Sekolah + ringkasan Tugas Online (Siswa, Guru, Kepala Sekolah)
    │   ├── master-data/           kelas, siswa, mata pelajaran, penugasan mengajar
    │   ├── schedule/
    │   ├── journal/               daftar & form jurnal + presensi + modal keterangan sakit/izin + aturan blokir hari libur
    │   ├── attendance/
    │   ├── assessment/            nilai, kategori penilaian, kelas perwalian
    │   ├── attitude/              catatan sikap & konseling (Tahap 2 aktif)
    │   ├── calendar/              kalender akademik, popover detail tanggal, & kelola libur admin (Tahap 2 aktif)
    │   ├── material/              bank materi ajar (Tahap 2 aktif)
    │   ├── teaching-document/     perangkat ajar CP/ATP, Modul Ajar, Prota & Prosem (Tahap 3 Tahap A & B aktif)
    │   ├── question-bank/         bank soal & penyusun kisi-kisi (Tahap 3 Tahap C aktif)
    │   ├── assignment/            tugas online guru (/tugas), penilaian (/tugas/$tugasId/pengerjaan), & pengerjaan siswa (/tugas-saya) (Tahap 4 aktif)
    │   ├── item-analysis/         analisis butir soal, remedial & pengayaan dari Asesmen Nilai maupun Tugas Online (Tahap 3 Tahap D & Tahap 4 Tahap D aktif)
    │   ├── supervision/           supervisi digital & review perangkat ajar Kepala Sekolah (Tahap 3 Tahap E aktif)
    │   ├── settings/              sekolah (termasuk 5/6 hari masuk), tahun ajaran, penilaian, presensi, unggah file
    │   ├── user-management/       daftar akun, generate kata sandi
    │   └── export/                tombol dan alur unduh PDF/Excel (jurnal, presensi, nilai, kisi-kisi, supervisi)
    │       └── (tiap fitur berisi: components/ dan queries/; queries/ berisi query dan mutation)
    │
    ├── components/                KOMPONEN UMUM (tidak tahu apa-apa soal fitur)
    │   ├── ui/                    card, card-styles, stat-card, button, button-styles, link-button, header-button,
    │   │                          badge, subject-code-badge, tabs, input, select, search-input, modal, toast,
    │   │                          data-table, table-row-actions, empty-state, loading-state, page-header
    │   ├── form/                  checkbox-field, radio-field, textarea-field, submit-button, form-error-alert,
    │   │                          field-error, password-strength-indicator, password-requirements-popover
    │   ├── feedback/              confirm-dialog (dipakai use-confirm), generated-password-modal, root-error
    │   └── layout/                app-shell, sidebar-user-dropdown, theme-toggle (button & switch)
    │
    ├── hooks/                     Hook umum: use-confirm, dan sejenisnya
    ├── lib/                       Fungsi bantu: format tanggal, format persen, query client
    │
    ├── shared/                    DIPAKAI LAYAR DAN SERVER
    │   ├── schemas/               Aturan Zod per fitur (satu sumber kebenaran)
    │   ├── constants/             Daftar peran, status presensi, dan sejenisnya
    │   └── types/
    │
    ├── server/                    SISI SERVER
    │   ├── app                    Hono utama (dipasang di routes/api)
    │   ├── auth/                  Konfigurasi Better Auth, status wajib ganti kata sandi
    │   ├── middleware/            Cek login dan cek peran
    │   ├── modules/               Satu folder per fitur: handler (routes) dan service (aturan bisnis)
    │   │   ├── auth/         master-data/  schedule/  journal/
    │   │   ├── attendance/   assessment/   settings/  user-management/
    │   │   ├── dashboard/    export/       attitude/  calendar/
    │   │   └── material/     teaching-document/  question-bank/  assignment/  item-analysis/  supervision/
    │   └── db/
    │       ├── schema/            Skema Drizzle per kelompok tabel
    │       ├── seed               Akun Admin pertama
    │       └── client             Koneksi database
    │
    └── styles/                    theme.css dan CSS utama
```

### Hubungan Antar Folder

| Folder | Boleh memakai | Tidak boleh memakai |
| --- | --- | --- |
| `routes/` | `features/`, `components/`, `hooks/`, `lib/`, `shared/` | `server/` (kecuali pintu masuk Hono di `routes/api`) |
| `features/` | `components/`, `hooks/`, `lib/`, `shared/` | `server/`, `routes/`, fitur lain |
| `components/` | `hooks/`, `lib/` | `features/`, `server/` |
| `server/` | `shared/` | `features/`, `components/`, `routes/` |
| `shared/` | Tidak bergantung pada folder lain | Semua folder lain |

- Jika dua fitur butuh hal yang sama, pindahkan ke `components/`, `lib/`, atau `shared/`. Jangan saling impor antar fitur.
- Aturan bisnis (rumus persentase kehadiran, pembobotan nilai, pengecekan total bobot 100 persen, serta penolakan simpan jurnal baru pada hari libur/akhir pekan) ada di `server/modules/*/service`, bukan hanya di komponen layar.
- Pengecekan peran ada di `server/middleware`, bukan hanya di menu.

### Aturan Penamaan

- Nama variabel, fungsi, dan komponen: bahasa **Inggris**.
- Komentar kode: bahasa **Indonesia**.
- Nama routes (halaman dan API): bahasa **Indonesia**, huruf kecil, dipisah tanda hubung. Contoh: `/masuk`, `/dasbor`, `/jurnal-mengajar`, `/presensi`, `/nilai`, `/api/jurnal-mengajar`.
- Nama tabel dan kolom database: mengikuti `PRD.md` bagian 6 (Indonesia).
- Nama file dan folder kode: huruf kecil dipisah tanda hubung (kebab-case), bahasa Inggris. Pengecualian: file di `routes/` mengikuti nama route (Indonesia) dan aturan file-based routing TanStack.
- Satu komponen per file.
- Jangan membuat folder fitur baru di luar ruang lingkup yang telah disetujui Project Owner.

## 10. Deployment

- Hosting: Vercel (free tier).
- Database: PostgreSQL di Supabase (free tier).
- Penyimpanan file Bank Materi Ajar & lampiran Perangkat Ajar (opsional): tautan online/form digital selalu aktif; unggah file maksimal 4 MB dapat diaktifkan via variabel lingkungan (`STORAGE_PROVIDER=supabase` atau `r2` beserta kredensial layanan terkait).
- Rahasia (kunci database, kunci Better Auth, kunci penyimpanan file) disimpan sebagai pengaturan lingkungan di Vercel, **tidak** ditulis di dalam proyek.
- Batas paket gratis bisa berubah, cek halaman resmi layanan.

## 11. Ekspor Dokumen

- Ekspor PDF dan Excel (jurnal mengajar, rekap absensi, daftar nilai, kisi-kisi penilaian, dan laporan supervisi digital) dibuat langsung oleh aplikasi memakai pustaka gratis **jsPDF + jspdf-autotable** (PDF) dan **ExcelJS** (Excel `.xlsx`), disertai sanitasi sel formula spreadsheet.

## 12. Status Kelengkapan Tahap

Seluruh fitur **MVP**, **Tahap 2 (Bagian 1: Tahap A–D)**, **Tahap 3 (Bagian 2: Tahap A–E)**, dan **Tahap 4 — Tugas Online (Bagian 3: Tahap A–E)** pada `PRD.md` telah dibangun dan melalui pemeriksaan akhir keamanan & kualitas—mencakup penyusunan dan penerbitan tugas oleh Guru (`/tugas`, `/tugas/form`), pengerjaan satu soal per layar dengan simpan draft otomatis & manual untuk Siswa (`/tugas-saya`, `/tugas-saya/$tugasId`), koreksi otomatis Pilihan Ganda + penilaian manual Uraian + kirim nilai berkonfirmasi ke asesmen + penerbitan hasil (`/tugas/$tugasId/pengerjaan`), integrasi hasil Tugas Online ke `/analisis-soal` (Indeks P & D Arikunto, daftar Remedial & Pengayaan) dan Dasbor Siswa/Guru/Kepala Sekolah, serta pengamanan penuh di server (validasi Origin lintas-situs global, pembaruan status atomik anti-duplikasi & anti-bentrok autosave, pemeriksaan jam server, isolasi kelas/siswa, dan pencegahan kebocoran kunci jawaban).

## 13. Catatan Keputusan Teknis

- Identitas aplikasi menggunakan nama **Kasiaar** (`Kasiaar - Administrasi Guru`).
- Jadwal mengajar dikelola oleh **Admin** (Guru dan Kepala Sekolah hanya membaca), dan pola hari masuk sekolah (5 atau 6 hari) diatur Admin di `/pengaturan/sekolah`.
- Indikator kekuatan kata sandi memetakan 5 syarat menjadi 3 tingkat (0–2 Lemah, 3–4 Sedang, 5 Kuat) menggunakan aturan Zod yang sama di layar dan server.
- Ganti kata sandi dijalankan lewat modal global (`ChangePasswordModal`) yang dipicu dari `SidebarUserDropdown`, `/pengaturan/akun`, atau paksaan otomatis saat `mustChangePassword` aktif di `/dasbor`; rute `/ganti-kata-sandi` dipertahankan sebagai pengalihan kompatibilitas.
- Penolakan pencatatan jurnal baru (dan pemindahan jurnal lama) ke hari libur kalender (`libur_nasional`, `libur_sekolah`) atau akhir pekan ditegakkan di `server/modules/journal/service` (HTTP `400`), selaras dengan penyembunyian bagian 2, 3, dan tombol Simpan di layar; jurnal lama yang sudah tercatat pada tanggal libur tetap dapat diedit pada tanggal yang sama.
- Seluruh gaya kartu dan kartu angka diseragamkan lewat `Card` (`padding`: `none`/`sm`/`md`/`lg`) dan `StatCard` di `src/components/ui/`.
