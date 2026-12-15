# AGENTS.md

Panduan kerja untuk AI Coding Agent (Cursor, Bolt.new, Lovable, dan sejenisnya) pada proyek **Kasiaar — Aplikasi Web Administrasi Guru**.

Project Owner **bukan programmer**. Jelaskan hasil kerja dengan bahasa sederhana dan hindari istilah teknis tanpa penjelasan singkat.

## 1. Dokumen Acuan

Baca sebelum mengerjakan apa pun:

1. `PRD.md`: apa yang dibangun dan fitur apa yang boleh dikerjakan.
2. `ARCHITECTURE.md`: bagaimana aplikasi disusun.

Jika dokumen bertentangan, ikuti `PRD.md`.

## 2. Aturan Utama

1. **Kerjakan Fitur MVP, fitur Tahap 2 aktif, fitur Tahap 3 (Tahap A–E), dan fitur Tahap 4 — Tugas Online (Tahap A–E) yang sudah disetujui** (`PRD.md` bagian 4.1, 4.2, 4.2.1, dan 4.2.2). Jangan menambah fitur baru di luar daftar tersebut tanpa persetujuan Project Owner.
2. **Jangan mengarang data atau keputusan.** Bagian bertanda `[...]` belum diputuskan. Berhenti dan tanyakan ke Project Owner. Jangan menebak angka, bobot, aturan nilai, atau nama.
3. **Tanpa layanan berbayar.** Pakai hanya layanan dengan paket gratis yang tercantum di `PRD.md` bagian 7. Minta persetujuan sebelum menambah layanan atau paket baru.
4. **Jangan menambah teknologi di luar tech-stack** tanpa persetujuan. Jika perlu pustaka tambahan (misalnya untuk ekspor PDF/Excel), pilih yang gratis dan jelaskan alasannya.
5. **Jangan menyimpan rahasia di dalam proyek** (kunci database, kunci login). Pakai pengaturan lingkungan.
6. **Kerjakan bertahap.** Selesaikan satu fitur, pastikan berjalan, baru lanjut. Jangan mengubah banyak bagian sekaligus.

## 3. Tech-Stack

TanStack Start + TanStack Redact, TanStack Router (SSR) + Router SSR Query, React Query, React Form, React Table, React Store, TanStack Charts, Hono, Drizzle, PostgreSQL (Supabase), Better Auth, Zod + @hono/zod-validator, Tailwind CSS + DaisyUI, Lucide, jsPDF + jspdf-autotable, ExcelJS, (opsional penyimpanan file gratis: Supabase Storage / Cloudflare R2 via `process.env`), Vercel.

**Hono berjalan di dalam TanStack Start.** Hanya ada satu proyek dan satu deployment. Jangan membuat server terpisah.

## 4. Aturan Kode dan Struktur

### Hak akses
- Pembatasan akses **wajib di server (API)**. Menyembunyikan menu di layar tidak cukup.
- Guru hanya mengakses data kelas dan mata pelajaran yang ia ampu, mengatur target pertemuannya sendiri, menyusun & mengajukan review perangkat ajar (CP/ATP, Modul Ajar, Prota & Prosem) untuk penugasannya sendiri, mengelola butir soal dan kisi-kisi miliknya sendiri di Bank Soal (`/bank-soal`), **membuat, mengubah, menghapus, menerbitkan, menilai uraian, mengirim nilai ke asesmen terhubung, dan menerbitkan hasil Tugas Online miliknya sendiri di `/tugas`**, menganalisis butir soal & melihat daftar remedial/pengayaan untuk asesmen maupun Tugas Online miliknya di `/analisis-soal`, membuat/mengelola catatan sikap & konseling buatannya sendiri untuk siswa di kelas yang ia ampu, serta mengelola materi ajar miliknya di Bank Materi. Wali Kelas hanya membaca data lintas mapel (termasuk hasil Tugas Online di kelas perwaliannya) dan seluruh catatan sikap & konseling di kelas perwaliannya. Siswa membaca nilai dan presensi dirinya sendiri, kalender akademik, bank materi ajar, serta **mengerjakan, menyimpan draft, dan mengumpulkan Tugas Online yang sudah diterbitkan untuk kelasnya di `/tugas-saya`** (tugas *draft* dan kelas lain ditolak di server; kunci jawaban & nilai tidak pernah dikirim sebelum hasil diterbitkan guru; `/tugas` ditolak 403 di server).
- Kepala Sekolah dan Admin adalah **dua peran terpisah** (dan tidak ada peran akun Pengawas terpisah). Kepala Sekolah membaca semua data termasuk catatan sikap & konseling, kalender akademik, bank materi ajar, bank soal & kisi-kisi, **tugas online beserta hasil pengerjaan (`/tugas`, `/tugas/$tugasId/pengerjaan`, baca-saja)**, analisis butir soal & daftar remedial/pengayaan, memantau kelengkapan dan progres ketercapaian materi, serta menjadi satu-satunya peninjau (*reviewer*) pada `/perangkat-ajar` dan `/supervisi` yang menyetujui atau mengembalikan perangkat ajar guru ke draft (tercatat di `catatan_supervisi`). Admin mengelola data dasar, jadwal mengajar, kalender akademik (`/pengaturan/kalender-akademik`), pengaturan unggah file (`/pengaturan/unggah-file`), dan akun pengguna. Admin juga boleh membaca jurnal, presensi, nilai, **ringkasan & hasil pengerjaan Tugas Online (`/tugas`, `/tugas/$tugasId/pengerjaan`, baca-saja)**, analisis butir soal & daftar remedial/pengayaan, kalender akademik, serta **membaca dan mengekspor** ringkasan supervisi di `/supervisi` (tidak bisa menyetujui/mengembalikan perangkat ajar), namun **tidak** memiliki akses ke catatan sikap & konseling, bank materi ajar, rincian perangkat ajar, maupun bank soal & kisi-kisi.
- Daftar peran akun: admin, kepala_sekolah, guru, siswa.
- Wali Kelas bukan peran akun. Statusnya ditentukan dari kolom wali kelas di tabel `kelas`.

### Akun dan login
- Satu sistem akun saja: tabel `users` digabung dengan tabel pengguna Better Auth. NIP dan peran ditambahkan di sana. Jangan buat kolom kata sandi sendiri.
- **Tidak ada pendaftaran mandiri.** Akun Guru dan Siswa dibuat oleh Admin.
- Kata sandi dibuat lewat tombol **Generate** di halaman Admin. Pembuatannya dilakukan di server (acak, memenuhi syarat: minimal 8 karakter, huruf besar, huruf kecil, angka, simbol). Tampilkan satu kali melalui `GeneratedPasswordModal` dengan tombol Salin dan jangan simpan dalam bentuk teks biasa. Reset dilakukan Admin dengan generate ulang.
- **Login:** staf (guru, kepala sekolah, admin) memakai email dan kata sandi. Siswa memakai **NISN** dan kata sandi. Halaman `/masuk` memakai satu kolom isian **Email atau NISN**, dan akun siswa dihubungkan ke tabel `siswa` lewat NISN dengan tetap memakai Better Auth.
- **Ganti kata sandi:** semua pengguna boleh mengganti kata sandi sendiri melalui **modal global Ganti Kata Sandi** (`ChangePasswordModal`) yang dapat dibuka dari `SidebarUserDropdown`, halaman `/pengaturan/akun`, atau rute kompatibilitas `/ganti-kata-sandi` (kata sandi lama, baru, konfirmasi, dengan password strength indicator dan requirements popover). Kata sandi hasil generate **wajib diganti saat login pertama**: simpan status wajib ganti di tabel pengguna, bawa lewat session di router context, dan selama aktif arahkan pengguna ke `/dasbor` dengan modal Ganti Kata Sandi terkunci (tidak bisa ditutup) hingga selesai. Berlaku juga setelah generate ulang dan untuk Admin dari seed. Setelah berhasil, status dicabut dan modal ditutup sehingga pengguna langsung memakai Dashboard.
- Akun Admin **pertama** dibuat lewat **seed** (skrip sekali jalan). Email dan kata sandi awalnya dari pengaturan lingkungan, bukan ditulis di kode, dan harus memenuhi aturan kata sandi. Setelah itu Admin membuat akun Admin lain dan Kepala Sekolah.

### Router
- Session dan queryClient disediakan lewat `createRootRouteWithContext`. Ambil session satu kali, jangan ambil ulang di tiap halaman.
- Halaman yang butuh login memeriksa session dari context. Belum login → halaman Masuk. Peran tidak berhak → halaman tanpa akses.
- Setiap halaman dengan pencarian, filter, atau pembagian halaman memakai `validateSearch` dengan Zod. Nilai tidak valid diganti nilai bawaan, bukan error.

### Validasi
- Semua data masuk divalidasi dengan Zod di server.
- Aturan Zod ditulis **sekali** lalu dipakai di layar dan server.

### Database
- Perubahan tabel lewat migrasi Drizzle.
- Nama tabel mengikuti `PRD.md` bagian 6 (huruf kecil dengan garis bawah).
- Bobot `kategori_penilaian` dalam satu penugasan mengajar harus berjumlah 100 persen.
- Tabel `pengaturan_sekolah` (satu baris) menyimpan pengaturan Admin. **Jangan mengisi nilai bawaan** untuk rentang nilai, batas ketuntasan, aturan remedial, dan aturan Sakit/Izin. Fitur yang bergantung padanya menampilkan empty state dengan tautan ke halaman pengaturan.
- Hanya satu tahun ajaran yang boleh aktif. Fitur Guru tidak bisa dipakai sebelum ada tahun ajaran aktif.

### Data (React Query)
- **Pintu tunggal data:** semua komunikasi antara layar dan API lewat TanStack React Query. *Query* dipakai untuk **membaca** data, *mutation* untuk **menyimpan, mengubah, dan menghapus** data.
- **Tanpa panggilan langsung:** komponen dan halaman tidak memanggil API sendiri. Semuanya lewat query dan mutation yang ditulis di folder `queries/` milik fitur itu.
- **Kunci query (query key):** disusun dari nama fitur, jenis data, dan parameter (termasuk pencarian, urutan, halaman, dan filter dari URL), ditulis sekali per fitur. Tujuannya agar data yang berbeda tidak saling menimpa.
- **Data awal di server (SSR):** data halaman disiapkan di server lewat queryClient dari router context, sehingga halaman langsung tampil berisi data.
- **Mutation berhasil:** (1) segarkan query yang terkait, (2) tampilkan toast berhasil, (3) kembali ke halaman sebelumnya sesuai aturan setelah Simpan.
- **Mutation gagal:** tampilkan toast gagal, tetap di form, isian tidak dihapus.
- **Status tampilan:** sedang memuat → Loading state (skeleton). Data kosong → Empty state. Saat mutation berjalan → tombol Simpan dinonaktifkan agar tidak terkirim dua kali.
- **Error akses:** jawaban server "belum login" mengarahkan ke `/masuk`. Jawaban "tidak berhak" menampilkan halaman tanpa akses.

### Struktur folder
Ikuti `ARCHITECTURE.md` bagian 9. Proyek sudah ada, jadi sesuaikan dengan struktur yang ada dan jangan memindahkan file tanpa izin.
- `routes/` hanya halaman yang tipis: penjagaan akses, `validateSearch`, dan memanggil fitur.
- `features/<nama-fitur>/` berisi tampilan per fitur (`components/` dan `queries/`).
- `components/` berisi komponen umum yang tidak tahu soal fitur.
- `shared/` berisi aturan Zod, konstanta, dan tipe yang dipakai layar dan server.
- `server/modules/<nama-fitur>/` berisi handler dan service (aturan bisnis). Rumus kehadiran dan pembobotan nilai ditulis di sini, bukan di komponen.
- Fitur tidak boleh mengimpor fitur lain. `server/` tidak boleh mengimpor `features/`, `components/`, atau `routes/`.
- Nama file dan folder kode: kebab-case bahasa Inggris. Jangan membuat folder untuk fitur yang belum masuk tahap pengerjaan saat ini.

### Routes aplikasi & pengaturan
- **Routes utama (terautentikasi):**
  - `/dasbor` (semua peran; memuat progres ketercapaian materi otomatis dari Prosem disetujui dengan cadangan target manual lewat modal **Atur Target** dan ringkasan Tugas Online terbit untuk Guru, pemantauan progres + dokumen menunggu review + ringkasan Tugas Online baca-saja untuk Kepala Sekolah, serta ringkasan nilai/presensi dan tugas belum dikerjakan/mendekati tenggat untuk Siswa)
  - `/jadwal-mengajar` (Admin kelola, Guru & Kepala Sekolah baca; terhubung penanda libur kalender)
  - `/jurnal-mengajar` & `/jurnal-mengajar/catat` (Guru kelola milik sendiri; Admin & Kepala Sekolah baca; pada hari libur kalender `libur_nasional`/`libur_sekolah` atau akhir pekan di luar hari masuk sekolah, pencatatan baru menyembunyikan bagian 2, 3, dan tombol Simpan serta ditolak di server HTTP `400`, sedangkan jurnal lama pada tanggal libur tetap tampil untuk diubah dan *Kegiatan Non-Belajar* tidak memblokir; apabila tanggal pertemuan melewati hari ini, bagian 3 Presensi Siswa disembunyikan beserta banner info dan tombol **Simpan Jurnal**, sehingga server menyimpan jurnal saja tanpa menghapus presensi lama serta menolak kiriman presensi baru untuk tanggal mendatang; status presensi Sakit/Izin dilengkapi modal keterangan opsional maks. 250 karakter; tautan opsional ke Modul Ajar)
  - `/presensi` (Guru, Wali Kelas, Admin, Kepala Sekolah, dan Siswa sesuai cakupan)
  - `/nilai` & `/nilai/$assessmentId` (Guru kelola; Admin, Kepala Sekolah, Siswa sesuai cakupan)
  - `/kelas-perwalian` (khusus Wali Kelas, baca-saja)
  - `/catatan-sikap` (Guru & Wali Kelas sesuai cakupan; Kepala Sekolah baca; Admin & Siswa ditolak 403)
  - `/kalender-akademik` (semua peran baca-saja; klik/ketuk tanggal bertanda agenda membuka popover detail agenda)
  - `/bank-materi` (Guru kelola milik sendiri; Kepala Sekolah & Siswa baca-saja; Admin ditolak 403)
  - `/perangkat-ajar` & `/perangkat-ajar/form` (Guru kelola CP/ATP, Modul Ajar, Prota & Prosem milik penugasannya dengan bantuan hari efektif kalender & saran jadwal di server serta membaca riwayat catatan supervisi; Kepala Sekolah baca & review; Admin & Siswa ditolak 403)
  - `/bank-soal` (Guru kelola butir soal PG/Uraian & kisi-kisi milik penugasannya sendiri serta ekspor PDF/Excel; Kepala Sekolah baca & ekspor; Admin & Siswa ditolak 403)
  - `/tugas`, `/tugas/form`, & `/tugas/$tugasId/pengerjaan` (Guru kelola, nilai uraian, kirim ke nilai awal asesmen dengan konfirmasi timpa, & terbitkan hasil untuk penugasannya sendiri; Wali Kelas baca-saja lintas mapel di kelas perwaliannya; Kepala Sekolah & Admin baca-saja; Siswa ditolak 403)
  - `/tugas-saya` & `/tugas-saya/$tugasId` (khusus Siswa: daftar tugas terbit kelasnya, kerjakan satu soal per layar dengan simpan draft otomatis & manual, kumpulkan 1 kali sebelum tenggat server, dan lihat nilai & kunci jawaban hanya setelah hasil diterbitkan guru; peran lain ditolak 403)
  - `/analisis-soal` (Guru kelola daftar butir & skor per butir asesmen miliknya maupun menganalisis langsung hasil Tugas Online miliknya dengan perhitungan Indeks P & D Arikunto di server, plus daftar remedial & pengayaan; Kepala Sekolah & Admin baca-saja; Siswa ditolak 403)
  - `/supervisi` (Kepala Sekolah pantau kelengkapan per guru, tinjau/setujui/kembalikan perangkat ajar dengan catatan riwayat `catatan_supervisi`, dan ekspor PDF/Excel; Admin baca-saja & ekspor; Guru & Siswa ditolak 403)
  - `/data-dasar/kelas`, `/data-dasar/siswa`, `/data-dasar/mata-pelajaran`, `/data-dasar/penugasan-mengajar` (Admin kelola, Kepala Sekolah baca, Guru & Siswa ditolak 403)
  - `/ganti-kata-sandi` (rute kompatibilitas yang membuka modal global Ganti Kata Sandi atau mengalihkan ke `/dasbor` bila status wajib ganti aktif)
- **Routes pengaturan:**
  - `/pengaturan` (menu, sesuai peran) dan `/pengaturan/akun` (semua peran; memuat profil baca-saja, tombol buka modal Ganti Kata Sandi, dan Theme toggle).
  - Admin: `/pengaturan/sekolah` (nama sekolah, jenjang, pola 5/6 hari masuk), `/pengaturan/tahun-ajaran`, `/pengaturan/penilaian`, `/pengaturan/presensi`, `/pengaturan/pengguna`, `/pengaturan/kalender-akademik`, `/pengaturan/unggah-file`.
  - Guru dan Wali Kelas: `/pengaturan/kategori-penilaian`.
  - Kepala Sekolah dan Siswa hanya `/pengaturan/akun`. Route lain menampilkan halaman tanpa akses, dan server juga memeriksa peran.
  - Presensi pada tanggal yang sama diperbarui, bukan digandakan.

### Perilaku saat menyimpan
- Berhasil: toast berhasil, lalu kembali ke **halaman sebelumnya** dengan pencarian, filter, dan nomor halaman yang sama.
- Gagal: tetap di form, toast gagal, isian tidak dihapus.
- Sebelum menghapus data apa pun, tampilkan `use-confirm`.

## 5. Komponen Reusable

**Seluruh komponen berikut sudah tersedia di `src/components/` dan wajib dipakai ulang di semua halaman.** Jangan membuat versi kartu, tombol, modal, atau isian formulir tersendiri di tiap halaman.

- **Tata letak (`components/layout/`):**
  - `AppShell`: kerangka halaman utama (sidebar desktop, laci menu HP, tajuk atas, serta modal global Ganti Kata Sandi)
  - `SidebarUserDropdown`: dropdown profil di bagian bawah sidebar berisi detail akun (nama, email/NISN, NIP, peran/Wali Kelas), pintasan **Pengaturan Akun** & **Ganti Kata Sandi**, sakelar geser **Mode Gelap**, dan tombol **Keluar** (tetap berdampingan dengan tombol mode gelap & keluar di tajuk atas)
  - `ThemeToggle`: mendukung varian tombol (`button`) untuk tajuk atas/pengaturan dan sakelar geser (`switch`) untuk dropdown sidebar
- **Kartu & struktur (`components/ui/`):**
  - `Card` (`card-styles`): kartu seragam dengan jarak dalam (*padding*) baku (`none`, `sm`, `md`, `lg`), variasi warna tema DaisyUI, dan helper `getCardClasses`
  - `StatCard`: kartu angka ringkasan standar
  - `PageHeader` dan `HeaderButton`
- **Tombol, navigasi, & tabel (`components/ui/`):**
  - `Button`, `LinkButton` (`button-styles`), `Badge`, `SubjectCodeBadge`, `Tabs`
  - `DataTable` (otomatis memakai `EmptyState` & `LoadingState`), `TableRowActions`, `EmptyState`, `LoadingState`
- **Dialog & umpan balik (`components/ui/` & `components/feedback/`):**
  - `Modal`: HP dari bawah, desktop di tengah
  - `ConfirmDialog` (`use-confirm`): selalu di tengah; ikon, warna, teks menyesuaikan kondisi (hapus, peringatan, konfirmasi biasa)
  - `GeneratedPasswordModal`: tampilan satu kali kata sandi hasil generate oleh Admin dengan tombol Salin
  - `Toast`: HP tengah atas, desktop pojok kanan atas
  - `RootError`: kartu galat aman tingkat akar
- **Input & formulir (`components/ui/` & `components/form/`):**
  - `Input`, `Select`, `SearchInput`
  - `CheckboxField`, `RadioField`, `TextareaField`, `SubmitButton`, `FormErrorAlert`, `FieldError`
  - `PasswordStrengthIndicator`: Lemah, Sedang, Kuat
  - `PasswordRequirementsPopover`: belum terpenuhi = bulat kosong, sudah = bulat bercentang hijau

Syarat kata sandi: minimal 8 karakter, huruf besar, huruf kecil, angka, simbol. Aturan sama dipakai di popover, indicator, dan server.

## 6. Tampilan

- Seluruh teks antarmuka berbahasa **Indonesia**.
- Utamakan tampilan **HP** (mobile first), lalu pastikan nyaman di desktop.
- Dua tema DaisyUI: terang (bawaan) dan gelap (mengikuti perangkat, bisa diganti manual lewat tajuk atas, `SidebarUserDropdown`, atau `/pengaturan/akun`).
- Pakai file `theme.css` yang dilampirkan apa adanya (salin ke folder styles dan impor di CSS utama). Jangan ubah nilai warna atau tambah tema. Semua warna komponen mengambil dari warna tema, bukan ditulis langsung.
- Ikon memakai Lucide.

## 6.1 Bahasa Kode dan Penamaan

- **Nama variabel, fungsi, dan komponen:** bahasa **Inggris**.
- **Komentar kode:** bahasa **Indonesia**.
- **Nama routes (alamat halaman dan alamat API):** bahasa **Indonesia**, huruf kecil, dipisah tanda hubung. Contoh: `/masuk`, `/dasbor`, `/jurnal-mengajar`, `/presensi`, `/nilai`, `/api/jurnal-mengajar`.
- **Nama tabel dan kolom database:** mengikuti `PRD.md` bagian 6 (Indonesia, huruf kecil dengan garis bawah), sedangkan nama variabel di kode tetap bahasa Inggris (misalnya `teachingJournals`, `attitudeNotes`, `academicCalendar`, `teachingMaterials`).
- **Teks antarmuka** untuk pengguna tetap bahasa Indonesia.

## 7. Urutan Kerja yang Disarankan

1. Siapkan proyek, tema, dan komponen reusable.
2. Database (hanya tabel MVP) dan Better Auth.
3. Login, router context, dan penjagaan halaman berdasarkan peran.
4. Pengaturan: `/pengaturan/akun`, `/ganti-kata-sandi`, `/pengaturan/sekolah`, `/pengaturan/tahun-ajaran`, `/pengaturan/penilaian`, `/pengaturan/presensi`, `/pengaturan/pengguna`.
5. Data dasar (kelas, siswa, mata pelajaran, penugasan guru).
6. Jadwal mengajar sederhana.
7. Jurnal mengajar dan presensi.
8. Input dan rekap nilai, termasuk `/pengaturan/kategori-penilaian`.
9. Ekspor PDF/Excel.
10. Dashboard (jadwal hari ini, grafik kehadiran, pemantauan kelengkapan).

Berhenti dan tanyakan jika menemukan tanda `[...]` yang menghalangi langkah berikutnya.

## 8. Checklist Sebelum Melaporkan Selesai

- [x] Hanya fitur MVP, Tahap 2 aktif, Tahap 3 (Tahap A–E), dan Tahap 4 (Tahap A–E) yang disetujui Project Owner yang dibuat (tanpa penambahan fitur di luar daftar).
- [x] Hak akses dan aturan bisnis kritis diperiksa di server untuk setiap peran (termasuk validasi Origin global pada rute mutasi, isolasi siswa & kelas pada Tugas Online, pencegahan kebocoran kunci jawaban sebelum hasil diterbitkan, pemeriksaan jam tenggat di server, pembaruan status atomik anti-duplikasi & anti-bentrok autosave, penguncian soal saat sudah dikerjakan siswa, isolasi catatan konseling, kepemilikan materi ajar, perangkat ajar, bank soal & kisi-kisi, analisis butir soal, target pertemuan, persetujuan supervisi khusus Kepala Sekolah, serta penolakan simpan jurnal baru pada hari libur/akhir pekan dengan tetap mengizinkan ubah jurnal lama).
- [x] Kata sandi hasil generate memenuhi semua syarat dan hanya tampil satu kali lewat `GeneratedPasswordModal`.
- [x] Pengguna dengan status wajib ganti kata sandi tidak bisa memakai halaman lain sebelum menyelesaikan modal global Ganti Kata Sandi.
- [x] Semua data masuk divalidasi dengan Zod di server (termasuk batas panjang jawaban uraian siswa maks. 10.000 karakter & maks. 100 jawaban pada Tugas Online, serta validasi magic-byte & ukuran 1–4 MB sesuai pengaturan unggah Admin untuk file materi dan lampiran perangkat ajar).
- [x] Seluruh komponen reusable (termasuk `Card`, `StatCard`, `SidebarUserDropdown`, tombol, lencana, tab, modal, dan form fields) dipakai seragam tanpa duplikat.
- [x] Halaman dengan filter memakai `validateSearch`.
- [x] Setelah Simpan kembali ke halaman sebelumnya.
- [x] Tidak ada panggilan API langsung dari komponen: semua lewat query dan mutation di `queries/` milik fitur.
- [x] Tampilan nyaman di HP dan desktop, tema terang dan gelap berfungsi (100% memakai warna tema DaisyUI tanpa warna ditulis langsung).
- [x] Tidak ada layanan berbayar, tidak ada rahasia tertulis di proyek.
- [x] Tidak ada data karangan; keputusan seluruh fitur MVP, Tahap 2, Tahap 3 (Tahap A–E), dan Tahap 4 (Tahap A–E) telah dikonfirmasi Project Owner dan tersinkronisasi di `PRD.md`, `ARCHITECTURE.md`, `AGENTS.md`, serta `README.md`.

## 9. Cara Melaporkan ke Project Owner

- Gunakan bahasa sederhana dan semi formal.
- Sebutkan apa yang sudah jadi, apa yang belum, dan apa yang perlu diputuskan Project Owner.
- Jika harus memakai istilah teknis, beri penjelasan singkat dalam kurung.
