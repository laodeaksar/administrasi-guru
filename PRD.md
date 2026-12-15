# PRD: Kasiaar — Aplikasi Web Administrasi Guru

*Dokumen spesifikasi proyek **Kasiaar**. Bagian bertanda `[...]` belum diinformasikan dan bersifat opsional hingga dilengkapi oleh Project Owner. Jangan mengarang isinya.*

## 1. Ringkasan Produk

**Kasiaar** adalah aplikasi web administrasi guru yang membantu perencanaan pembelajaran, pelaksanaan kelas harian, dan pengolahan nilai siswa, dengan acuan **Kurikulum Merdeka**.

- **Nama aplikasi:** Kasiaar (Kasiaar - Administrasi Guru).
- **Jenjang pendidikan & hari masuk:** diisi Admin lewat halaman Pengaturan Sekolah (`/pengaturan/sekolah`), termasuk pola 5 hari (Senin–Jumat) atau 6 hari (Senin–Sabtu).
- **Masalah yang diselesaikan:** `[Masalah utama belum dijelaskan]`
- **Platform:** Web (bisa dibuka lewat browser di HP maupun laptop).
- **Peran pengguna:** Guru, Wali Kelas, Kepala Sekolah, Admin, dan Siswa.
- **Perkiraan pengguna:** sekitar 20 orang, sudah termasuk siswa.

## 2. Target Pengguna

### Guru
- Mengelola kelas dan mata pelajaran yang diampu sendiri: jurnal, absensi, nilai, perangkat ajar (CP/ATP, Modul Ajar, Prota, dan Prosem), serta bank soal (Pilihan Ganda & Uraian) dan kisi-kisi penilaian.
- Mencatat catatan sikap (positif, pelanggaran) dan konseling untuk siswa di kelas yang diampu, serta melihat catatan yang dibuatnya sendiri (semua guru boleh membuat catatan konseling, tanpa peran khusus Guru BK).

### Wali Kelas
- Guru yang juga bisa melihat rekap nilai dan absensi **lintas mata pelajaran** untuk kelas perwaliannya.
- Dapat melihat seluruh catatan sikap (positif, pelanggaran) dan catatan konseling siswa di kelas perwaliannya.

### Kepala Sekolah
- Peran terpisah dari Admin. Memantau kelengkapan administrasi guru, melihat data (hanya membaca) termasuk seluruh catatan sikap dan catatan konseling, serta menjadi satu-satunya peninjau (*reviewer*) yang menyetujui atau mengembalikan perangkat ajar guru ke draft. Tidak ada peran akun pengawas terpisah.

### Admin
- Peran terpisah dari Kepala Sekolah. Mengelola data dasar (kelas, siswa, mata pelajaran, penugasan guru) dan membuat akun Guru dan Siswa beserta kata sandinya.
- Admin juga boleh **melihat** jurnal, presensi, dan nilai.
- Admin **tidak** memiliki akses ke catatan sikap maupun catatan konseling.
- Akun Admin **pertama** dibuat lewat *seed* (skrip yang dijalankan sekali untuk mengisi data awal ke database). Setelah itu Admin membuat akun Admin lain dan akun Kepala Sekolah. Email dan kata sandi awal diambil dari pengaturan lingkungan, tidak ditulis di dalam kode.

### Siswa
- Melihat nilai dan absensi miliknya sendiri, kalender akademik, serta bank materi ajar.
- Mengerjakan **Tugas Online** yang sudah diterbitkan oleh guru untuk kelasnya melalui `/tugas-saya` dan `/tugas-saya/$tugasId` (Tahap B — aktif), serta melihat nilai dan kunci jawaban miliknya sendiri hanya setelah guru menerbitkan hasil penilaian (Tahap C — aktif). Tugas berstatus *draft* tidak pernah terlihat oleh Siswa.
- Siswa **tidak** memiliki akses ke catatan sikap, catatan konseling, perangkat ajar, bank soal & kisi-kisi, analisis butir soal, supervisi, maupun halaman pengelolaan tugas guru (`/tugas`).
- Akun dibuat oleh Admin, bukan mendaftar sendiri (lihat bagian 5).
- Login memakai **NISN** dan kata sandi dari Admin.

## 3. User Flow

### Alur Guru
1. Guru **login** (masuk dengan email dan kata sandi dari Admin).
2. Guru melihat Dashboard berisi jadwal mengajar hari ini.
3. Guru memilih jadwal atau kelas yang sedang berlangsung.
4. Guru mengisi **jurnal mengajar**, mencatat **presensi** siswa, lalu menekan **Simpan**.
5. Di akhir penilaian, guru menginput nilai siswa dan melihat rekapnya.
6. Bila perlu, guru mengunduh laporan dalam format PDF atau Excel.

### Alur Wali Kelas
1. Wali kelas login lalu membuka menu **Kelas Perwalian**.
2. Wali kelas melihat rekap nilai dan absensi semua mata pelajaran di kelasnya (hanya membaca).

### Alur Kepala Sekolah
1. Login lalu membuka Dashboard pemantauan.
2. Melihat guru mana yang sudah dan belum mengisi jurnal, absensi, dan nilai.
3. Melihat data (hanya membaca).

### Alur Admin
1. Login lalu membuka menu pengelolaan.
2. Mengelola data dasar kelas, siswa, mata pelajaran, dan penugasan guru.
3. Membuat akun Guru dan Siswa, lalu men-generate kata sandinya.

### Alur Siswa
1. Siswa login dengan **NISN** dan kata sandi dari Admin.
2. Siswa membuka menu Nilai, Absensi, Bank Materi, atau **Tugas Saya** (`/tugas-saya`).
3. Pada **Tugas Saya**, siswa memilih tugas terbit untuk kelasnya, mengerjakan satu soal per layar (jawaban tersimpan sebagai draft secara berkala maupun lewat tombol Simpan Draft), lalu menekan **Kumpulkan** sebelum tenggat.
4. Siswa tidak bisa mengubah jawaban setelah dikumpulkan dan tidak bisa melihat data siswa lain.

## 4. Fitur

> Pembagian fitur MVP, Tahap 2, dan Tahap 3 di bawah ini telah disepakati bersama Project Owner dan seluruhnya sudah berjalan di aplikasi.

### 4.1 Fitur MVP (Wajib ada di rilis pertama)

1. **Login dan hak akses per peran**: Guru, Wali Kelas, Kepala Sekolah, Admin, dan Siswa melihat menu dan data sesuai perannya (disebut *Role-Based Access*, yaitu pembagian hak akses berdasarkan peran). Pengguna bisa mengganti kata sandi sendiri melalui modal global Ganti Kata Sandi (juga tersedia rute kompatibilitas `/ganti-kata-sandi`), **wajib** menggantinya saat login pertama, serta memiliki **dropdown profil akun di bilah samping** (*sidebar*) berisi detail akun, pintasan Pengaturan Akun & Ganti Kata Sandi, sakelar geser Mode Gelap, dan tombol Keluar (berdampingan dengan tombol mode gelap dan keluar di tajuk atas).
2. **Data dasar**: Admin mengelola daftar kelas, siswa, mata pelajaran, dan penugasan guru ke kelas (*CRUD*, yaitu tambah, lihat, ubah, hapus). Admin juga membuat akun Guru dan Siswa serta men-**generate** kata sandinya.
3. **Jadwal mengajar mingguan sederhana**: guru melihat jadwal mengajarnya per hari.
4. **Jurnal mengajar harian**: form cepat berisi tanggal, kelas, materi yang diajarkan, catatan kejadian khusus, dan refleksi pembelajaran.
5. **Presensi siswa**: pencatatan Hadir, Sakit, Izin, Alpa per mata pelajaran—dilengkapi modal keterangan opsional (maksimal 250 karakter) saat memilih status **Sakit** atau **Izin**—dengan persentase kehadiran bulanan dan per semester dihitung otomatis.
6. **Input dan rekap nilai**: nilai formatif (tugas harian, kuis) dan sumatif (tengah dan akhir semester) dengan pembobotan otomatis.
7. **Ekspor PDF/Excel**: jurnal mengajar, rekap absensi, dan daftar nilai siap cetak.
8. **Dashboard ringkasan**: jadwal hari ini dan grafik kehadiran siswa.
9. **Pengaturan**: halaman pengaturan sesuai peran (lihat bagian 4.3).

### 4.2 Fitur Aktif — Tahap 2

Empat fitur berikut telah dipindahkan ke daftar **fitur aktif** (dikerjakan bertahap sesuai arahan Project Owner):

1. **Catatan sikap dan konseling** (Tahap A — aktif): pencatatan karakter positif, pelanggaran tata tertib, prestasi non-akademik, dan konseling siswa di `/catatan-sikap`. Semua guru boleh mencatat ketiga kategori untuk siswa di kelas yang diampu. Akses baca: Guru pencatat, Wali Kelas (kelas perwaliannya), dan Kepala Sekolah (hanya baca); Admin dan Siswa tidak memiliki akses.
2. **Kalender akademik** (Tahap B — aktif): pengaturan hari efektif sekolah mengikuti pola hari masuk di `/pengaturan/sekolah` (bawaan 5 hari Senin–Jumat, dapat diubah Admin ke 6 hari Senin–Sabtu), hari libur nasional, libur sekolah, dan kegiatan non-belajar yang diisi manual oleh Admin di `/pengaturan/kalender-akademik`. Hanya `libur_nasional` dan `libur_sekolah` yang mengurangi hari efektif semester (dihitung otomatis di server). Tampilan kalender baca-saja tersedia untuk semua peran di `/kalender-akademik` dilengkapi **popover detail agenda** saat tanggal bertanda agenda diklik/diketuk (nyaman di HP dan desktop), serta terhubung ke `/jadwal-mengajar`, Dasbor, Prota/Prosem, dan **aturan pemblokiran pencatatan jurnal baru pada hari libur/akhir pekan** di `/jurnal-mengajar/catat` (bagian Catatan Jurnal Mengajar, Presensi Siswa, dan tombol Simpan disembunyikan serta ditolak di server; jurnal lama pada tanggal libur tetap tampil untuk diubah, dan *Kegiatan Non-Belajar* tidak memblokir pencatatan).
3. **Bank materi ajar** (Tahap C — aktif): guru menyimpan presentasi, modul PDF, tautan video, dan LKPD di `/bank-materi` memakai tautan online (selalu aktif) maupun unggah file (maksimal 4 MB; format PDF, PPT/PPTX, DOC/DOCX, JPG/PNG) melalui Supabase Storage atau Cloudflare R2 yang dipilih lewat pengaturan lingkungan (`process.env`). Guru hanya dapat mengubah/menghapus materi miliknya; Kepala Sekolah dan Siswa hanya membaca; Admin tidak memiliki akses.
4. **Dashboard progres ketercapaian materi** (Tahap D — aktif, terhubung Prosem Tahap 3B): target pertemuan otomatis mengambil jumlah rencana pertemuan dari **Prosem yang sudah disetujui Kepala Sekolah**, dengan **target manual** (melalui modal **Atur Target** di `/dasbor`) sebagai cadangan bila belum ada Prosem disetujui atau jika Prosem dikembalikan ke draft. Progres dihitung di server dari jumlah jurnal mengajar dibagi target pertemuan aktif (maksimal 100%, kosong secara bawaan tanpa pembagian nol). Dasbor Guru menampilkan grafik ketercapaian per kelas dan mata pelajaran dengan TanStack Charts; Dasbor Kepala Sekolah menampilkan progres seluruh guru (hanya membaca) dengan penanda **Tertinggal** bagi progres di bawah 50% dari target.

### 4.2.1 Fitur Aktif — Tahap 3 (Bagian 2, seluruh Tahap A–E aktif)

Lima fitur berikut telah dipindahkan dari daftar fitur masa depan ke daftar **fitur aktif** atas persetujuan Project Owner dan seluruhnya telah selesai dibangun serta diverifikasi:

1. **Penyusunan perangkat ajar — CP/ATP dan Modul Ajar** *(Tahap A — aktif)*: form digital di `/perangkat-ajar` memakai komponen **Standar Kurikulum Merdeka (Kemendikbudristek)** (CP/ATP: fase, elemen, rumusan CP, daftar TP berurutan & JP, catatan; Modul Ajar: informasi umum, komponen inti, lampiran teks & lampiran file opsional sesuai pengaturan unggah Admin). Alur status: `draft` → `menunggu_review` → `disetujui`. Hanya **Kepala Sekolah** yang melakukan review (menyetujui atau mengembalikan ke draft; tanpa akun Pengawas terpisah). Dokumen berstatus `disetujui` terkunci sampai dikembalikan ke draft oleh Kepala Sekolah. Modul Ajar dapat ditautkan secara opsional ke form Jurnal Mengajar (`/jurnal-mengajar/catat`).
2. **Program Tahunan (Prota) dan Program Semester (Prosem)** *(Tahap B — aktif)*: bagian dari `/perangkat-ajar` (memakai tabel `perangkat_ajar` tanpa tabel baru) dengan format **Standar Kurikulum Merdeka (Kemendikbudristek)**. Server menghitung otomatis **hari efektif**, **pekan efektif**, dan kalender pekan per bulan (menandai pekan libur penuh) langsung dari **Kalender Akademik** sehingga perubahan hari libur otomatis memperbarui angka hari efektif. Alokasi JP dan jumlah pertemuan per minggu mengambil saran otomatis dari **Jadwal Mengajar** yang sudah ada dan tetap boleh disesuaikan guru. Alur status dan review Kepala Sekolah sama dengan Tahap A (`draft` → `menunggu_review` → `disetujui`). Prosem yang sudah disetujui otomatis menjadi target pertemuan utama pada Dashboard Progres Ketercapaian Materi (dengan target manual guru sebagai cadangan).
3. **Bank soal dan kisi-kisi** *(Tahap C — aktif)*: halaman `/bank-soal` bagi Guru untuk menyimpan butir soal (**Pilihan Ganda** dan **Uraian**) dengan 3 tingkat kesulitan (**Mudah**, **Sedang**, **Sulit**), kunci/pedoman jawaban, dan tautan Tujuan Pembelajaran (pilih cepat dari dokumen CP/ATP guru atau ketik manual), lalu menyusun **Kisi-Kisi** dari butir soal pilihan lengkap dengan ringkasan otomatis per Tujuan Pembelajaran & tingkat kesulitan serta ekspor PDF/Excel (`/api/ekspor/kisi-kisi`). Guru hanya mengelola butir soal dan kisi-kisi miliknya sendiri; Kepala Sekolah hanya membaca dan mengekspor; Admin dan Siswa ditolak (`403`) di server.
4. **Analisis butir soal serta daftar siswa remedial atau pengayaan** *(Tahap D — aktif)*: halaman `/analisis-soal` bagi Guru untuk mengatur daftar butir soal pada suatu asesmen (impor otomatis dari Kisi-Kisi Bank Soal atau buat manual) dan memasukkan skor per butir tiap siswa, lalu server menghitung **Tingkat Kesukaran (Indeks P)** dan **Daya Pembeda (Indeks D)** menggunakan **Standar Arikunto** (3 kategori kesukaran: Sukar, Sedang, Mudah; 5 kategori daya pembeda: Sangat Jelek, Jelek, Cukup, Baik, Sangat Baik) tanpa mengubah cara hitung nilai akhir. Menampilkan daftar **Remedial** (mengikuti Batas Ketuntasan, disertai tombol menuju input nilai remedial `/nilai/$assessmentId`) dan daftar **Pengayaan** (mengikuti **Ambang Nilai Pengayaan** yang diatur Admin di `/pengaturan/penilaian`, kosong secara bawaan). Guru hanya mengelola asesmen miliknya; Kepala Sekolah dan Admin hanya membaca; Siswa ditolak (`403`) di server.
5. **Supervisi digital untuk Kepala Sekolah** *(Tahap E — aktif)*: memakai peran **Kepala Sekolah** yang sudah ada (tanpa peran akun Pengawas terpisah). Halaman `/supervisi` menampilkan kelengkapan administrasi per guru (status perangkat ajar: belum ada, draft, menunggu review, disetujui; ditambah jurnal, presensi, dan nilai pada periode semester/bulan terpilih) tanpa nilai atau skor penilaian kinerja guru, antrean review perangkat ajar (menyetujui atau mengembalikan ke draft beserta catatan revisi yang tercatat di riwayat tabel `catatan_supervisi` dan tampil di layar Guru), serta ekspor laporan supervisi ke PDF dan Excel (`/api/ekspor/supervisi`). Dasbor Kepala Sekolah menampilkan ringkasan dokumen menunggu review beserta tautan langsung ke antrean. Hanya Kepala Sekolah yang berwenang menyetujui/mengembalikan; Admin hanya membaca dan mengekspor; Guru dan Siswa ditolak (`403`) di server.

### 4.2.2 Fitur Aktif — Tahap 4 (Tugas Online)

Fitur **Tugas Online** telah disetujui Project Owner dan seluruh tahapnya (Tahap A, B, C, dan D) sudah aktif:

1. **Tahap A — Guru Membuat dan Menerbitkan Tugas** *(aktif)*: halaman `/tugas` dan `/tugas/form` bagi Guru untuk membuat, mengubah, menghapus (dengan `use-confirm`), menyusun daftar soal, serta menerbitkan tugas ke kelas penugasannya. Mendukung soal **Pilihan Ganda** dan **Uraian** (keduanya), yang dapat **diambil dari Bank Soal** (milik penugasan yang sama) maupun **ditulis langsung** pada form tugas lengkap dengan urutan soal dan skor maksimal tiap soal. Mendukung jadwal buka & **tenggat waktu** (*tidak boleh terlambat*, *1 kali pengerjaan*), tautan **opsional** ke satu asesmen pada penugasan yang sama, serta kebijakan nilai & kunci jawaban baru tampil ke siswa **setelah guru menerbitkan hasil penilaian**. Tugas berstatus `draft` tidak terlihat oleh siswa. Tugas yang sudah diterbitkan (`terbit`) dan sudah mulai dikerjakan siswa **mengunci perubahan soal dan penghapusan tugas** di layar maupun di server.
2. **Tahap B — Halaman Pengerjaan Tugas Siswa** *(aktif)*: halaman `/tugas-saya` dan `/tugas-saya/$tugasId` (khusus Siswa, utamakan tampilan HP) menampilkan daftar tugas berstatus `terbit` untuk kelas siswa saja lengkap dengan status (`belum_mulai`, `sedang_dikerjakan`, `dikumpulkan`, `sudah_dinilai`) dan tenggat. Pengerjaan menampilkan **satu soal per layar** dilengkapi tombol *Sebelumnya / Berikutnya* dan navigasi nomor soal (menandai soal terjawab/belum terjawab). Jawaban tersimpan sebagai **draft otomatis berkala** dan lewat tombol **Simpan Draft**. Tombol **Kumpulkan** memakai `use-confirm` yang menampilkan jumlah soal belum dijawab; pengumpulan hanya 1 kali (idempoten, tanpa data ganda), aturan waktu buka & tenggat dihitung di server (menolak terlambat), jawaban terkunci setelah dikumpulkan, serta **kunci jawaban dan nilai tidak pernah dikirim ke siswa sebelum guru menerbitkan hasil**.
3. **Tahap C — Penilaian Tugas, Koreksi Uraian, & Terbit Hasil** *(aktif)*: halaman `/tugas/$tugasId/pengerjaan` menampilkan daftar seluruh siswa di kelas (termasuk yang belum mulai/belum mengumpulkan) beserta status dan nilainya dengan `DataTable`. Soal **Pilihan Ganda dinilai otomatis di server** saat pengumpulan dengan membandingkan jawaban terhadap kunci. Soal **Uraian dinilai manual** oleh guru dengan skor (`0` hingga skor maksimal soal) dan catatan per soal. Nilai tugas dihitung di server mengikuti rentang nilai dari `/pengaturan/penilaian` (menampilkan `EmptyState` dengan tautan pengaturan bila belum diisi Admin) dan dapat **dikirim ke kolom nilai awal asesmen terhubung** tanpa menimpa nilai manual yang sudah ada tanpa konfirmasi, serta tanpa mengubah rumus nilai akhir dan pembobotan yang sudah ada. Guru dapat menekan **Terbitkan Hasil** agar nilai dan kunci jawaban tampil ke siswa (hanya untuk hasilnya sendiri). Kepala Sekolah dan Admin hanya membaca; Wali Kelas hanya membaca hasil lintas mapel di kelas perwaliannya.
4. **Tahap D — Hubungan ke Analisis Butir Soal & Dasbor** *(aktif)*: halaman `/analisis-soal` menyediakan pemilih **Sumber Data** (**Asesmen Nilai** dan **Tugas Online**) tanpa mengubah tabel database maupun perilaku asesmen biasa. Pada sumber **Tugas Online**, skor per soal dari jawaban siswa (`jawaban_siswa.skor`) untuk seluruh pengerjaan yang sudah dikumpulkan maupun selesai dinilai (`dikumpulkan` dan `sudah_dinilai`) langsung dihitung di server memakai kalkulator **Standar Arikunto (Indeks P & Indeks D)** yang sama, beserta **Daftar Remedial** dan **Daftar Pengayaan** mengikuti ambang dari `/pengaturan/penilaian`. Pada `/dasbor`: **Siswa** melihat daftar tugas yang belum dikerjakan dan mendekati tenggat, **Guru** melihat daftar tugas terbit beserta jumlah siswa yang sudah mengumpulkan, dan **Kepala Sekolah** melihat ringkasan baca-saja seluruh sekolah; seluruh kondisi memuat dan kosong memakai `LoadingState` dan `EmptyState`.

> **Instruksi untuk AI Builder:** Kerjakan hanya fitur MVP, Tahap 2, Tahap 3 (Tahap A–E), dan **Tahap 4 (Tahap A–D)** yang sudah disetujui. Jangan menambah fitur baru di luar daftar tanpa persetujuan Project Owner.

### 4.3 Pengaturan (Routes)

Nilai yang bisa berbeda antar sekolah dibuat sebagai **pengaturan di dalam aplikasi**, bukan ditulis tetap di kode. Dengan begitu Admin atau Guru bisa mengaturnya sendiri tanpa menunggu programmer.

| Route | Pengguna | Isi |
| --- | --- | --- |
| `/pengaturan` | Semua peran | Menu pengaturan. Hanya menampilkan menu yang boleh dibuka oleh perannya |
| `/pengaturan/akun` | Semua peran | Profil (nama, email atau NISN, NIP untuk staf, peran; hanya dibaca), tombol **Ganti Kata Sandi** (membuka modal global ganti kata sandi), dan Theme toggle |
| `/pengaturan/sekolah` | Admin | Nama sekolah, jenjang pendidikan, dan pola hari masuk sekolah (5 hari Senin–Jumat atau 6 hari Senin–Sabtu) |
| `/pengaturan/tahun-ajaran` | Admin | Tambah, ubah, hapus tahun ajaran dan semester, serta tandai satu yang **aktif** (hanya boleh satu) |
| `/pengaturan/penilaian` | Admin | Rentang nilai (terendah dan tertinggi), batas ketuntasan, **ambang nilai pengayaan** (opsional, kosong bawaan), dan aturan nilai remedial (menggantikan nilai awal, atau dibatasi nilai maksimal) |
| `/pengaturan/presensi` | Admin | Apakah status Sakit dihitung hadir, dan apakah status Izin dihitung hadir |
| `/pengaturan/pengguna` | Admin | Daftar akun, membuat akun (Guru, Siswa, Kepala Sekolah, Admin), generate dan generate ulang kata sandi |
| `/pengaturan/kalender-akademik` | Admin | Tambah, ubah, dan hapus hari libur nasional, libur sekolah, serta kegiatan non-belajar per tahun ajaran aktif/terpilih |
| `/pengaturan/unggah-file` | Admin | Aktif/nonaktif unggah file baru (file lama tetap bisa diunduh), pilihan penyedia server (Otomatis / Supabase Storage / Cloudflare R2), batas ukuran file (1–4 MB), dan jenis format file yang diizinkan — berlaku seragam untuk Bank Materi Ajar dan Perangkat Ajar |
| `/pengaturan/kategori-penilaian` | Guru (termasuk Wali Kelas) | Kelola kategori penilaian dan bobot persen untuk tiap kelas dan mata pelajaran yang diampu. Total bobot wajib 100 persen |

**Aturan menu:** Wali Kelas memakai menu yang sama dengan Guru. Kepala Sekolah dan Siswa hanya melihat `/pengaturan/akun`. Jika pengguna membuka route yang bukan haknya, tampilkan halaman tanpa akses. Pemeriksaan juga dilakukan di server.

> **Instruksi untuk AI Builder:**
> - Semua pengaturan Admin disimpan di tabel `pengaturan_sekolah` (satu baris), kecuali tahun ajaran yang memakai tabel `tahun_ajaran`.
> - **Jangan mengisi nilai bawaan sendiri** untuk rentang nilai, batas ketuntasan, aturan remedial, dan aturan Sakit/Izin. Biarkan kosong sampai Admin mengisinya.
> - Selama pengaturan yang dibutuhkan belum diisi, fitur terkait (input nilai, persentase kehadiran) menampilkan empty state dengan tombol menuju halaman pengaturan yang tepat.
> - Fitur Guru tidak bisa dipakai sebelum ada tahun ajaran yang aktif.

## 5. Panduan Logika Aplikasi

- **Login:** Staf (Guru, Kepala Sekolah, Admin) masuk dengan **email** dan kata sandi. Siswa masuk dengan **NISN** dan kata sandi, memakai satu kolom isian berlabel **Email atau NISN**. Saat tombol Masuk ditekan, cocokkan dengan data akun. Jika cocok, arahkan ke Dashboard sesuai peran. Jika tidak cocok, tampilkan pesan "Email/NISN atau kata sandi salah".
- **Akun dan kata sandi:** Tidak ada pendaftaran mandiri. Akun Guru dan Siswa dibuat oleh Admin. Saat Admin menekan tombol Generate, sistem membuat kata sandi acak yang memenuhi semua syarat pada bagian 7.5, menampilkannya **satu kali** melalui modal khusus beserta tombol Salin, lalu menyimpannya dalam bentuk terenkripsi. Jika pengguna lupa kata sandi, Admin men-generate kata sandi baru (reset lewat generate ulang).
- **Ganti kata sandi:** Semua pengguna boleh mengganti kata sandinya sendiri melalui **modal global Ganti Kata Sandi** yang dapat dibuka dari dropdown profil di bilah samping, halaman `/pengaturan/akun`, maupun tautan kompatibilitas `/ganti-kata-sandi`. Kata sandi hasil generate **wajib diganti saat login pertama**: sistem mencatat status wajib ganti, dan selama status itu aktif pengguna diarahkan ke `/dasbor` dengan modal Ganti Kata Sandi yang terbuka otomatis dan tidak dapat ditutup hingga selesai. Form berisi kata sandi lama, kata sandi baru, dan konfirmasi kata sandi baru, dengan Password strength indicator dan Password requirements popover. Setelah berhasil, status wajib ganti dicabut dan pengguna langsung memakai Dashboard. Status wajib ganti juga berlaku setelah Admin men-generate ulang kata sandi, dan untuk akun Admin dari seed.
- **Pembatasan akses:** Guru hanya melihat dan mengubah data kelas dan mata pelajaran yang ia ampu. Wali Kelas hanya **membaca** data kelas perwaliannya. Kepala Sekolah **membaca** semua data dan memantau kelengkapan. Admin mengelola data dasar dan akun pengguna. Admin juga boleh melihat jurnal, presensi, dan nilai. Siswa hanya membaca data dirinya sendiri.
- **Jurnal mengajar & pembatasan hari libur:** Saat guru memilih jadwal dan menekan Simpan, simpan tanggal, kelas, mata pelajaran, materi, catatan kejadian, dan refleksi sebagai satu entri jurnal. Jika tanggal pada **pencatatan jurnal baru** jatuh pada **Libur Nasional**, **Libur Sekolah**, atau **akhir pekan** di luar pola hari masuk sekolah (5 atau 6 hari/minggu), layar menampilkan peringatan serta **menyembunyikan bagian 2 (Catatan Jurnal Mengajar), bagian 3 (Presensi Siswa), dan tombol Simpan**, dan server menolak penyimpanan baru (HTTP `400`). Khusus **jurnal lama** yang sudah tercatat pada tanggal libur/akhir pekan tetap ditampilkan bagian 2 dan 3 agar bisa diperbaiki pada tanggal yang sama, namun pemindahan jurnal lama ke tanggal libur/akhir pekan tetap ditolak di server. *Kegiatan Non-Belajar* tidak memblokir pencatatan jurnal.
- **Presensi:** Saat guru memilih kelas, mata pelajaran, dan tanggal, tampilkan daftar siswa. Khusus apabila **tanggal pertemuan melewati hari ini**, bagian **3. Presensi Siswa** disembunyikan beserta banner info singkat dan tombol berubah menjadi **Simpan Jurnal**, sehingga guru tetap bisa menyimpan jurnal mengajar saja tanpa mengisi presensi siswa (server mengizinkan presensi kosong untuk tanggal mendatang, menolak kiriman presensi baru untuk tanggal mendatang, dan tidak menghapus data presensi lama jika sudah ada). Pada tanggal hari ini atau sudah lewat, saat guru memilih status **Sakit** atau **Izin**, muncul **modal keterangan opsional** (maksimal 250 karakter) untuk mencatat alasan singkat; bila status diubah kembali ke Hadir atau Alpa, keterangan otomatis dikosongkan. Saat Simpan ditekan, simpan status dan keterangan tiap siswa. Jika presensi tanggal itu sudah ada, perbarui, jangan buat data ganda.
- **Persentase kehadiran:** Jumlah pertemuan siswa berstatus Hadir dibagi total pertemuan, dikali 100 persen, dihitung per bulan dan per semester. Apakah Sakit dan Izin dihitung hadir mengikuti `/pengaturan/presensi`.
- **Pembobotan nilai:** Nilai akhir adalah jumlah dari nilai tiap komponen dikali bobotnya. Bobot mengikuti kategori penilaian yang diatur Guru di `/pengaturan/kategori-penilaian`. Tolak nilai kosong atau di luar rentang yang diatur di `/pengaturan/penilaian`.
- **Ekspor:** Saat tombol Unduh ditekan, buat file PDF atau Excel dari data yang sedang ditampilkan, memakai pustaka gratis (tanpa layanan berbayar).
- **Pemantauan Kepala Sekolah:** Tampilkan status kelengkapan per guru: sudah atau belum mengisi jurnal, presensi, dan nilai pada periode yang dipilih.
- **Catatan sikap dan konseling:** Guru mencatat kejadian positif, pelanggaran, atau konseling bagi siswa di kelas yang ia ampu di `/catatan-sikap`. Guru hanya melihat catatan buatannya sendiri; Wali Kelas melihat catatan buatannya sendiri serta seluruh catatan siswa di kelas perwaliannya; Kepala Sekolah hanya membaca semua catatan; Admin dan Siswa tidak memiliki akses.
- **Kalender akademik dan hari efektif:** Pola hari masuk sekolah diatur oleh Admin di `/pengaturan/sekolah` (`5` hari Senin–Jumat sebagai bawaan, atau `6` hari Senin–Sabtu) dan otomatis menyelaraskan Kalender Akademik, perhitungan minggu efektif Prota/Prosem, pilihan hari pada Jadwal Mengajar, serta pemeriksaan akhir pekan pada form jurnal. Admin mengisi manual hari libur nasional, libur sekolah, dan kegiatan non-belajar di `/pengaturan/kalender-akademik`. Server menghitung hari efektif per semester dengan mengurangi hari sekolah hanya untuk `libur_nasional` dan `libur_sekolah` (kegiatan non-belajar tidak mengurangi hari efektif). Semua peran dapat melihat kalender di `/kalender-akademik` dan mengklik/mengetuk tanggal bertanda agenda untuk membuka **popover detail agenda** (tanggal, jenis, keterangan, dan rentang tanggal). Penanda hari libur juga terhubung ke `/jadwal-mengajar`, Dasbor, dan aturan pemblokiran jurnal baru pada `/jurnal-mengajar/catat`.
- **Bank materi ajar:** Guru dapat menyimpan materi melalui tautan online (selalu aktif) atau unggah file (maksimal 4 MB; format PDF, PPT/PPTX, DOC/DOCX, JPG/PNG) di `/bank-materi` dengan pemeriksaan jenis dan ukuran file di server. Guru hanya mengubah dan menghapus materi miliknya sendiri; Kepala Sekolah dan Siswa hanya membaca; Admin tidak memiliki akses.
- **Progres ketercapaian materi:** Server otomatis mengambil target jumlah pertemuan per semester dari **Prosem yang sudah disetujui Kepala Sekolah**, dan memakai **target manual** guru (dari modal **Atur Target** di `/dasbor`) sebagai cadangan bila belum ada Prosem disetujui. Progres dihitung dari jumlah jurnal dibagi target pertemuan aktif (maksimal 100%, aman tanpa pembagian nol saat target belum diisi). Kepala Sekolah memantau progres semua guru (hanya membaca) dengan penanda **Tertinggal** untuk progres di bawah 50%.
- **Perangkat ajar (CP/ATP, Modul Ajar, Prota, dan Prosem):** Guru menyusun perangkat ajar untuk penugasan mengajarnya sendiri di `/perangkat-ajar` memakai komponen Standar Kurikulum Merdeka dan lampiran file opsional (mengikuti pengaturan unggah Admin). Khusus Prota dan Prosem, server menyediakan acuan **hari efektif** dan **pekan efektif** otomatis dari Kalender Akademik serta saran JP/pertemuan mingguan dari Jadwal Mengajar (boleh disesuaikan guru). Guru menyimpan sebagai `draft`, lalu mengirim ke `menunggu_review`. Hanya **Kepala Sekolah** yang dapat menyetujui (`disetujui`) atau mengembalikan ke `draft` beserta catatan review. Dokumen `disetujui` terkunci dari perubahan maupun penghapusan sampai dikembalikan ke `draft`. Form Jurnal Mengajar (`/jurnal-mengajar/catat`) mendukung pemilihan Modul Ajar secara opsional tanpa memengaruhi jurnal lama.
- **Bank soal dan kisi-kisi:** Guru mengelola koleksi butir soal (**Pilihan Ganda** dan **Uraian**) dengan 3 tingkat kesulitan (**Mudah**, **Sedang**, **Sulit**) di `/bank-soal` untuk penugasan mengajarnya sendiri. Tujuan Pembelajaran dapat dipilih langsung dari dokumen CP/ATP milik guru (tautan opsional `perangkat_ajar_id`) atau diketik manual. Guru menyusun dokumen **Kisi-Kisi** dari butir soal penugasan yang sama dengan ringkasan sebaran per Tujuan Pembelajaran & tingkat kesulitan yang dihitung otomatis di server, serta dapat diekspor ke PDF dan Excel. Kepala Sekolah hanya membaca dan mengekspor; Admin dan Siswa ditolak di server.
- **Analisis butir soal, remedial, dan pengayaan:** Di `/analisis-soal`, pengguna dapat memilih sumber **Asesmen Nilai** (Guru mengatur daftar butir dari Kisi-Kisi/manual dan mengisi skor per butir tanpa mengubah rumus nilai akhir) atau sumber **Tugas Online** (membaca langsung skor per soal dari `jawaban_siswa` pada seluruh pengerjaan berstatus `dikumpulkan` dan `sudah_dinilai` tanpa mengubah tabel database). Server menghitung **Tingkat Kesukaran (P)** (*rata-rata skor ÷ skor maksimal*) dan **Daya Pembeda (D)** (*rata-rata proporsi 50% kelompok atas − 50% kelompok bawah*) sesuai kategori **Standar Arikunto** dengan perlindungan penuh terhadap pembagian nol. Daftar **Remedial** mengikuti Batas Ketuntasan (atau batas ketercapaian asesmen terhubung), dan daftar **Pengayaan** mengikuti **Ambang Nilai Pengayaan** dari `/pengaturan/penilaian`. Kepala Sekolah dan Admin hanya membaca; Siswa ditolak di server.
- **Supervisi digital Kepala Sekolah:** Di `/supervisi`, Kepala Sekolah memantau kelengkapan per guru (perangkat ajar, jurnal, presensi, dan nilai pada semester aktif atau bulan terpilih tanpa skor kinerja guru), meninjau perangkat ajar yang menunggu review lalu menyetujui atau mengembalikannya ke draft dengan catatan revisi yang tersimpan pada riwayat tabel `catatan_supervisi` (terbaca oleh Guru di `/perangkat-ajar`), serta mengekspor laporan supervisi ke PDF dan Excel. Admin hanya membaca dan mengekspor (persetujuan/pengembalian ditolak `403` di server); Guru dan Siswa ditolak (`403`) mengakses `/supervisi`. Dasbor Kepala Sekolah menampilkan ringkasan perangkat ajar menunggu review dengan tautan langsung ke antrean.
- **Tugas Online (Tahap A — Guru Membuat & Menerbitkan Tugas):** Di `/tugas` dan `/tugas/form`, Guru membuat, mengubah, menghapus (dengan `use-confirm`), menyusun soal (Pilihan Ganda & Uraian; ambil dari Bank Soal milik penugasan yang sama atau tulis langsung dengan urutan & skor maksimal), mengatur jadwal buka & tenggat tutup (aturan: tidak boleh terlambat, 1 kali kerjakan, hasil & kunci tampil setelah guru menerbitkan hasil penilaian), menautkan secara opsional ke satu asesmen pada penugasan yang sama, lalu menerbitkan tugas (`draft` → `terbit`). Soal dan penghapusan tugas otomatis **terkunci** di layar maupun server jika tugas sudah diterbitkan dan sudah ada siswa yang mulai mengerjakan (`pengerjaan_tugas` bukan `belum_mulai`). Guru lain (selain Wali Kelas kelas terkait untuk baca-saja) ditolak (`403`) di server; Kepala Sekolah dan Admin hanya membaca; Siswa ditolak (`403`) pada `/tugas`. Tugas berstatus `draft` tidak pernah terlihat oleh siswa.
- **Tugas Online (Tahap B — Siswa Mengerjakan & Mengumpulkan):** Di `/tugas-saya`, Siswa hanya melihat tugas berstatus `terbit` untuk kelasnya pada tahun ajaran aktif beserta status (`belum_mulai`, `sedang_dikerjakan`, `dikumpulkan`, `sudah_dinilai`) dan tenggat. Di `/tugas-saya/$tugasId`, pengerjaan memakai tampilan **satu soal per layar** dengan navigasi nomor soal, serta **simpan draft otomatis berkala + tombol Simpan Draft** agar jawaban aman bila halaman tertutup. Tombol **Kumpulkan** memakai `use-confirm` yang menyebutkan jumlah soal belum dijawab. Jam buka dan tenggat dihitung sepenuhnya di server (tidak menerima pengumpulan terlambat), 1 siswa unik per 1 pengerjaan (pembaruan status atomik di server sehingga simpan draft bersamaan maupun menekan Kumpulkan berulang tidak menggandakan atau menimpa data), jawaban terkunci setelah dikumpulkan, siswa lain/kelas lain ditolak di server, dan **kunci jawaban serta nilai tidak pernah disertakan dalam respons server sebelum guru menerbitkan hasil**. Setelah berhasil mengumpulkan, tampil toast sukses dan siswa kembali ke `/tugas-saya`.
- **Tugas Online (Tahap C — Penilaian, Kirim Nilai, & Terbit Hasil):** Pilihan Ganda dinilai otomatis di server saat pengumpulan; soal Uraian dinilai manual oleh guru di `/tugas/$tugasId/pengerjaan` (skor maksimal tidak boleh melebihi skor soal, disertai catatan opsional). Nilai total dihitung di server ke dalam rentang nilai `/pengaturan/penilaian` (tampil `EmptyState` dengan tautan pengaturan bila belum diatur Admin) dan dapat dikirim ke kolom `nilai_awal` asesmen terhubung tanpa menimpa nilai manual yang sudah ada tanpa konfirmasi eksplisit serta tanpa mengubah rumus nilai akhir/pembobotan. Setelah guru menekan **Terbitkan Hasil**, siswa dapat melihat nilai dan kunci jawaban untuk tugas miliknya sendiri. Kepala Sekolah dan Admin hanya membaca; Wali Kelas hanya membaca hasil kelas perwaliannya.
- **Konfirmasi hapus:** Sebelum menghapus data apa pun, tampilkan pesan konfirmasi.
- **Tampilan & navigasi profil:** Harus nyaman dipakai di layar HP (*mobile first*). Bagian bawah bilah samping (sidebar desktop & laci menu HP) menyediakan **dropdown profil pengguna** berisi detail akun (nama, email/NISN, NIP, peran/Wali Kelas), pintasan **Pengaturan Akun** dan **Ganti Kata Sandi**, sakelar geser **Mode Gelap**, serta tombol **Keluar**. Tombol pengalih mode gelap dan Keluar juga tetap tersedia di tajuk atas (*header*).
- **Setelah Simpan:** Saat data berhasil disimpan, tampilkan toast berhasil lalu kembalikan pengguna ke **halaman sebelumnya**, lengkap dengan pencarian, filter, dan nomor halaman yang tadi dipakai. Jika gagal, tetap di form, tampilkan toast gagal, dan jangan hapus isian pengguna. Pengecualian: setelah ganti kata sandi wajib saat login pertama, modal ditutup dan pengguna langsung memakai Dashboard.

## 6. Struktur Data (Database)

Database menyimpan semua data aplikasi dalam tabel-tabel yang saling terhubung (disebut *database relasional*, memakai PostgreSQL). Berikut daftar tabel dan tahap pengerjaannya.

| Tabel | Isi data | Tahap |
| --- | --- | --- |
| users | Akun pengguna: NIP (boleh kosong), nama, email, kata sandi terenkripsi, peran | MVP |
| tahun_ajaran | Tahun ajaran dan semester, dengan penanda yang sedang aktif | MVP |
| kelas | Nama kelas, tingkat, tahun ajaran, dan wali kelasnya | MVP |
| mata_pelajaran | Kode dan nama mata pelajaran | MVP |
| siswa | NISN, nama, jenis kelamin, status aktif | MVP |
| anggota_kelas | Siswa mana berada di kelas mana pada tahun ajaran tertentu | MVP |
| pengampu_mapel | Guru mana mengajar mata pelajaran apa di kelas mana, beserta target pertemuan per semester (opsional) | MVP |
| jadwal_mengajar | Hari, jam mulai, dan jam selesai untuk tiap penugasan mengajar | MVP |
| jurnal_mengajar | Tanggal, pertemuan ke berapa, materi, catatan kejadian, refleksi | MVP |
| presensi_siswa | Status Hadir, Sakit, Izin, Alpa beserta keterangan opsional (untuk Sakit/Izin) per siswa di tiap jurnal | MVP |
| kategori_penilaian | Jenis penilaian (misalnya Tugas Harian, SAS) beserta bobot persennya | MVP |
| asesmen | Satu sesi ulangan atau tugas: judul, tanggal, batas ketercapaian | MVP |
| nilai_siswa | Nilai awal, nilai remedial, nilai akhir, dan catatan per siswa | MVP |
| pengaturan_sekolah | Satu baris berisi nama sekolah, jenjang, pola hari masuk (`hari_masuk_per_minggu`: 5 atau 6, bawaan 5), rentang nilai, batas ketuntasan, ambang pengayaan, aturan nilai remedial, pengaturan unggah file, serta apakah Sakit dan Izin dihitung hadir | MVP |
| catatan_sikap | Catatan positif, pelanggaran, atau konseling siswa (siswa, guru pencatat, tanggal, kategori, deskripsi) | Tahap 2 (Aktif) |
| kalender_akademik | Tanggal/rentang tanggal, jenis (libur nasional, libur sekolah, kegiatan non-belajar), dan keterangan per tahun ajaran | Tahap 2 (Aktif) |
| materi_ajar | Bank materi ajar guru (pemilik guru, mata pelajaran, judul, jenis, sumber tautan atau file, keterangan) | Tahap 2 (Aktif) |
| perangkat_ajar | Perangkat ajar per penugasan mengajar: jenis (CP/ATP, Modul Ajar, Prota, Prosem, LKPD), judul, isi terstruktur fleksibel (JSONB), lampiran file opsional, status review (`draft`, `menunggu_review`, `disetujui`), serta catatan & jejak review Kepala Sekolah | Tahap 3 (Aktif — Tahap A & B) |
| butir_soal | Koleksi butir soal per penugasan mengajar: tautan opsional ke CP/ATP (`perangkat_ajar_id`), kode & rumusan Tujuan Pembelajaran, jenis (`pilihan_ganda`, `uraian`), tingkat kesulitan (`mudah`, `sedang`, `sulit`), isi soal, opsi pilihan ganda (JSONB), kunci/pedoman jawaban, dan pedoman penskoran | Tahap 3 (Aktif — Tahap C) |
| kisi_kisi | Dokumen kisi-kisi penilaian per penugasan mengajar: judul, label asesmen opsional, dan catatan | Tahap 3 (Aktif — Tahap C) |
| butir_kisi_kisi | Relasi butir soal di dalam satu kisi-kisi: nomor urut soal, indikator soal opsional, dan bobot skor | Tahap 3 (Aktif — Tahap C) |
| butir_analisis_asesmen | Daftar nomor butir soal, label/indikator, skor maksimal, dan tautan opsional ke `butir_soal` pada satu asesmen | Tahap 3 (Aktif — Tahap D) |
| hasil_butir_siswa | Skor yang diperoleh setiap siswa pada setiap butir soal di `butir_analisis_asesmen` untuk menghitung Indeks P dan Indeks D | Tahap 3 (Aktif — Tahap D) |
| catatan_supervisi | Riwayat persetujuan dan pengembalian perangkat ajar (`perangkat_ajar_id`, peninjau Kepala Sekolah, aksi `disetujui`/`dikembalikan`, catatan revisi, dan waktu; tanpa skor kinerja guru) | Tahap 3 (Aktif — Tahap E) |
| tugas | Tugas online per penugasan mengajar: judul, petunjuk, status (`draft`, `terbit`), waktu buka, tenggat tutup, penanda terbit hasil penilaian, dan tautan opsional ke `asesmen` | Tahap 4 (Aktif — Tahap A) |
| soal_tugas | Daftar soal pada satu `tugas`: urutan soal, skor maksimal, tautan opsional ke `butir_soal`, jenis (`pilihan_ganda`/`uraian`), isi soal, opsi pilihan ganda (JSONB), kunci/pedoman jawaban, dan pedoman penskoran | Tahap 4 (Aktif — Tahap A) |
| pengerjaan_tugas | Satu baris unik per siswa per `tugas`: status (`belum_mulai`, `sedang_dikerjakan`, `dikumpulkan`, `sudah_dinilai`), waktu mulai, waktu kumpul, dan nilai total | Tahap 4 (Aktif — Tahap A) |
| jawaban_siswa | Jawaban siswa untuk tiap `soal_tugas` pada satu `pengerjaan_tugas`, beserta skor per soal dan catatan guru | Tahap 4 (Aktif — Tahap A) |

### Hubungan Antar Tabel

- **pengampu_mapel adalah pusat relasi.** Jadwal, jurnal, perangkat ajar, bank soal, kisi-kisi, tugas online, dan kategori penilaian semuanya merujuk ke satu penugasan mengajar (guru + kelas + mata pelajaran + tahun ajaran), sehingga data tidak diulang di setiap catatan harian.
- **Siswa dan kelas dipisah lewat anggota_kelas.** Saat kenaikan kelas, data siswa tidak tertimpa dan arsip nilai serta absensi tahun lalu tetap utuh.
- **Presensi menempel pada jurnal.** Setiap pertemuan punya satu jurnal, dan presensi tiap siswa disimpan di bawah jurnal itu.
- **Nilai mengikuti rantai:** penugasan mengajar → kategori penilaian → asesmen → nilai siswa.
- **Kolom `perangkat_ajar_id` di jurnal mengajar bersifat opsional** dan terhubung ke `perangkat_ajar` (`ON DELETE SET NULL`), sehingga jurnal lama tanpa perangkat ajar tetap utuh dan berjalan normal.
- **Kolom `perangkat_ajar_id` di `butir_soal` juga bersifat opsional** (`ON DELETE SET NULL`), sehingga guru dapat memilih TP dari dokumen CP/ATP atau mengetik manual, dan butir soal tetap aman meskipun dokumen CP/ATP dihapus.
- **Analisis butir menempel pada `asesmen`** melalui `butir_analisis_asesmen` → `hasil_butir_siswa`, terpisah dari tabel `nilai_siswa` sehingga tidak mengubah cara hitung nilai akhir yang sudah berjalan.
- **Riwayat supervisi menempel pada `perangkat_ajar`** melalui `catatan_supervisi` (`ON DELETE CASCADE`), sehingga seluruh jejak persetujuan dan pengembalian tidak tertimpa saat guru merevisi dokumen.
- **Tugas online (`tugas`)** merujuk ke `pengampu_mapel` (`ON DELETE CASCADE`) dan opsional ke `asesmen` (`ON DELETE SET NULL`). `soal_tugas` merujuk ke `tugas` (`ON DELETE CASCADE`) dan opsional ke `butir_soal` (`ON DELETE SET NULL`) sambil menyimpan salinan isi soal agar isi tugas tidak berubah mendadak jika bank soal diedit. `pengerjaan_tugas` bersifat unik per kombinasi `(tugas_id, siswa_id)` dan menampung `jawaban_siswa` unik per `(pengerjaan_tugas_id, soal_tugas_id)`.

### Catatan untuk AI Builder

- Gunakan database **PostgreSQL** (tersedia gratis di Supabase, lihat bagian 7).
- Buat tabel **MVP**, tabel **Tahap 2 (Aktif)** (`catatan_sikap`, `kalender_akademik`, `materi_ajar`), tabel **Tahap 3 (Aktif — Tahap A–E)** (`perangkat_ajar`, `butir_soal`, `kisi_kisi`, `butir_kisi_kisi`, `butir_analisis_asesmen`, `hasil_butir_siswa`, `catatan_supervisi`, plus kolom opsional `pengaturan_sekolah.batas_pengayaan`), serta tabel **Tahap 4 (Aktif — Tahap A)** (`tugas`, `soal_tugas`, `pengerjaan_tugas`, `jawaban_siswa`) lewat migrasi Drizzle.
- Pastikan bobot semua kategori penilaian dalam satu penugasan mengajar berjumlah 100 persen.
- Peran **Wali Kelas** tidak disimpan sebagai peran akun, melainkan ditentukan dari kolom wali kelas di tabel kelas.
- Peran akun: admin, kepala_sekolah, guru, dan **siswa** (tambahkan peran siswa ke daftar peran pada ERD). Akun siswa dihubungkan ke tabel `siswa` lewat **NISN**, dan NISN dipakai sebagai pengenal login siswa. Cara teknis agar siswa bisa login dengan NISN (bukan email) ditentukan AI Builder, tetap memakai Better Auth.

## 7. Tech-Stack dan Komponen

### 7.1 Tech-Stack Gratis (Rp0)

| Kebutuhan | Teknologi | Keterangan |
| --- | --- | --- |
| Dasar aplikasi | TanStack Start + TanStack Redact | Redact adalah versi React yang lebih ringan, sehingga aplikasi lebih cepat dimuat |
| Halaman dan navigasi | TanStack Router (mode SSR) | SSR = halaman disiapkan di server sebelum dikirim ke browser |
| Penghubung SSR dan data | TanStack React Router SSR Query | Menghubungkan Router yang dirender di server dengan React Query |
| Pengambilan data | TanStack React Query | Mengambil dan menyimpan sementara (cache) data dari server |
| Formulir | TanStack React Form | Mengelola isian dan pemeriksaan form |
| Tabel data | TanStack React Table | Tabel dengan urutan, pencarian, dan halaman |
| State bersama | TanStack React Store | Menyimpan data yang dipakai banyak halaman, misalnya tema |
| Grafik | TanStack Charts | Untuk grafik kehadiran di Dashboard |
| Server API | Hono | Kerangka server yang ringan |
| Akses database | Drizzle | Penghubung antara aplikasi dan database (disebut *ORM*) |
| Database | PostgreSQL | Tersedia gratis di Supabase (free tier) |
| Login | Better Auth | Menangani akun, kata sandi, dan sesi login |
| Validasi data | Zod + @hono/zod-validator | Memeriksa data yang masuk sebelum disimpan |
| Tampilan | Tailwind CSS + DaisyUI | Gaya dan komponen siap pakai |
| Ikon | Lucide | Kumpulan ikon |
| Ekspor dokumen | jsPDF + jspdf-autotable & ExcelJS | Membuat laporan PDF dan Excel siap cetak secara gratis |
| Penyimpanan file materi *(opsional)* | Supabase Storage / Cloudflare R2 | Paket gratis opsional untuk unggah file Bank Materi (maksimal 4 MB); mode tautan online selalu aktif |
| Hosting | Vercel | Tersedia gratis (free tier) untuk proyek kecil |

> **Catatan:** Supabase (PostgreSQL) dipakai untuk database, sedangkan Supabase Auth tidak dipakai karena login ditangani Better Auth. Untuk Bank Materi Ajar, tautan online selalu aktif tanpa layanan tambahan; jika unggah file diaktifkan lewat pengaturan lingkungan (`STORAGE_PROVIDER`), tersedia pilihan gratis Supabase Storage atau Cloudflare R2. Perkiraan pengguna sekitar **20 orang, sudah termasuk siswa**, sehingga paket gratis mencukupi. Batasnya bisa berubah, jadi cek halaman resmi tiap layanan.

> **Instruksi untuk AI Builder:** Tabel `users` pada Struktur Data **digabung** dengan tabel pengguna milik Better Auth, jadi hanya ada satu sistem akun. Kolom tambahan dari ERD (NIP dan peran) ditambahkan ke tabel pengguna tersebut, sedangkan kata sandi dikelola Better Auth sehingga tidak perlu kolom kata sandi sendiri.

**Aturan:** Jangan memakai layanan berbayar tanpa persetujuan Project Owner.

### 7.2 Komponen Reusable (dipakai ulang di semua halaman)

| Kelompok | Komponen | Perilaku |
| --- | --- | --- |
| Tata Letak | `AppShell` | Kerangka utama halaman setelah masuk (bilah samping desktop, laci menu HP, tajuk atas, serta pemasangan modal global Ganti Kata Sandi) |
| Tata Letak | `SidebarUserDropdown` | Dropdown profil di bagian bawah bilah samping: detail akun (nama, email/NISN, NIP, peran/Wali Kelas), pintasan **Pengaturan Akun** & **Ganti Kata Sandi**, sakelar geser **Mode Gelap**, dan tombol **Keluar** |
| Tata Letak | `ThemeToggle` | Pengalih tema terang atau gelap dalam dua bentuk: tombol (`button`) untuk tajuk atas/pengaturan dan sakelar geser (`switch`) untuk dropdown profil bilah samping |
| Kartu & Struktur | `Card` (`card-styles`) | Kartu seragam untuk seluruh permukaan konten dengan ukuran jarak dalam (*padding*) baku (`none`, `sm`, `md`, `lg`), variasi warna tema DaisyUI, dan dukungan gaya kartu interaktif |
| Kartu & Struktur | `StatCard` | Kartu angka ringkasan standar (label, angka utama, ikon opsional, dan keterangan) untuk Dasbor dan ringkasan laporan |
| Kartu & Struktur | `PageHeader` & `HeaderButton` | Judul halaman, keterangan singkat, tombol kembali opsional, dan tombol aksi utama di samping judul |
| Tombol & Navigasi | `Button` & `LinkButton` | Tombol aksi dan tombol tautan seragam dengan variasi warna tema, ukuran, ikon, serta status memuat (*loading*) |
| Tombol & Navigasi | `Badge` & `SubjectCodeBadge` | Lencana status seragam (warna mengikuti tema) serta lencana kode mata pelajaran baku |
| Tombol & Navigasi | `Tabs` | Navigasi tab seragam untuk berpindah sub-bagian di dalam satu halaman |
| Tabel & Data | `DataTable` & `TableRowActions` | Tabel standar dengan pencarian, urutan, pembagian halaman (otomatis menampilkan `EmptyState` dan `LoadingState`) serta kumpulan tombol aksi baris yang seragam |
| Tabel & Data | `EmptyState` & `LoadingState` | Tampilan ikon & pesan singkat saat data kosong serta kerangka abu-abu (*skeleton*) saat memuat |
| Dialog & Umpan Balik | `Modal` | Dialog standar: di HP muncul dari bawah layar (*bottom sheet*), di desktop muncul di tengah layar |
| Dialog & Umpan Balik | `ConfirmDialog` (`use-confirm`) | Dialog konfirmasi berbasis `Modal`, **selalu di tengah** layar baik di HP maupun desktop; ikon, warna, dan teks menyesuaikan kondisi (hapus, peringatan, konfirmasi biasa) |
| Dialog & Umpan Balik | `GeneratedPasswordModal` | Modal khusus Admin yang menampilkan kata sandi hasil generate **satu kali** lengkap dengan tombol Salin |
| Dialog & Umpan Balik | `Toast` | Notifikasi singkat setelah aksi (berhasil atau gagal). Di HP muncul di tengah atas layar, di desktop di pojok kanan atas |
| Dialog & Umpan Balik | `RootError` | Kartu tampilan aman saat terjadi galat tak terduga di tingkat halaman/aplikasi |
| Input & Formulir | `Input`, `Select`, `SearchInput` | Kolom input teks/angka/tanggal, daftar pilihan, dan kotak pencarian dengan gaya dan pesan galat seragam |
| Input & Formulir | `CheckboxField`, `RadioField`, `TextareaField`, `SubmitButton`, `FormErrorAlert`, `FieldError` | Komponen formulir baku untuk kotak centang, pilihan radio, teks panjang, tombol simpan dengan status memuat, peringatan galat form, dan pesan galat kolom |
| Kata Sandi | `PasswordStrengthIndicator` | Batang kekuatan kata sandi di bawah kolom password dengan label tingkat (Lemah, Sedang, Kuat) berwarna mengikuti tema dan berubah langsung saat mengetik |
| Kata Sandi | `PasswordRequirementsPopover` | Daftar syarat kata sandi yang muncul saat kolom password dipilih: belum terpenuhi = bulat kosong, sudah terpenuhi = bulat bercentang hijau |

> **Instruksi untuk AI Builder:** Seluruh komponen di atas sudah tersedia di `src/components/`. Wajib pakai ulang komponen tersebut di semua halaman dan jangan membuat versi kartu, tombol, modal, atau isian formulir tersendiri.

### 7.3 Status Halaman di Alamat URL

Pencarian, urutan, nomor halaman, dan filter (misalnya kelas, mata pelajaran, tanggal, atau semester) disimpan di bagian akhir alamat halaman (disebut *search params*, yaitu bagian setelah tanda tanya di URL). Dengan begitu halaman tetap sama setelah di-refresh, bisa di-bookmark, dan tombol Kembali di browser berfungsi.

> **Instruksi untuk AI Builder:** Setiap halaman yang punya pencarian, filter, atau pembagian halaman wajib memakai `validateSearch` dari TanStack Router dengan Zod untuk memeriksa nilai di URL. Nilai yang tidak valid (misalnya halaman minus atau tanggal rusak) diganti dengan nilai bawaan, bukan menampilkan error. Data table membaca dan menulis kondisinya lewat URL ini.

### 7.4 Data Bersama Lewat Router Context

Data yang dibutuhkan banyak halaman disediakan **sekali** di akar aplikasi lewat `createRootRouteWithContext` dari TanStack Router, lalu bisa dipakai semua halaman tanpa diambil berulang. Isinya antara lain:

- **Session**: data login saat ini, yaitu siapa yang sedang masuk, perannya, serta status wajib ganti kata sandi (dari Better Auth).
- **queryClient**: pengelola data milik React Query, dibutuhkan agar data bisa disiapkan di server (SSR).

> **Instruksi untuk AI Builder:** Ambil session satu kali saat halaman dibuka, lalu teruskan lewat context. Jangan mengambil session ulang di tiap halaman. Halaman yang butuh login memeriksa session dari context sebelum tampil: jika belum login, arahkan ke halaman Masuk. Jika perannya tidak berhak, tampilkan halaman tanpa akses. Menu dan tombol juga membaca peran dari context agar tampilannya sesuai peran (Guru, Wali Kelas, Kepala Sekolah, Admin, Siswa).

### 7.5 Aturan Kata Sandi

Syarat kata sandi ditampilkan lewat Password requirements popover dan Password strength indicator. Syarat yang berlaku:

- Minimal 8 karakter
- Mengandung huruf besar
- Mengandung huruf kecil
- Mengandung angka
- Mengandung simbol

> **Instruksi untuk AI Builder:** Daftar syarat di popover dan penilaian di indicator harus memakai aturan yang sama. Aturan yang sama juga diperiksa di server dengan Zod, karena pemeriksaan di layar saja bisa dilewati. Komponen ini dipakai di semua form yang mengisi kata sandi, yaitu form Ganti Kata Sandi. Kata sandi hasil generate oleh Admin juga **harus memenuhi semua syarat** di atas.

### 7.6 Tema Tampilan

Aplikasi memiliki dua tema DaisyUI, yaitu terang dan gelap.

- **Terang** adalah tema bawaan. **Gelap** dipakai otomatis jika perangkat pengguna diatur ke mode gelap, dan bisa diganti manual lewat Theme toggle.
- Warna utama bernuansa **biru**. Status memakai hijau (berhasil), kuning (peringatan), merah (error), dan biru muda (info).
- Sudut komponen membulat, tampilan datar tanpa bayangan dan tanpa efek tekstur.

> **Instruksi untuk AI Builder:** Pakai file `theme.css` yang dilampirkan bersama dokumen ini apa adanya. Jangan mengubah nilai warna atau menambah tema lain. Semua warna komponen (termasuk indicator kata sandi dan toast) harus mengambil dari warna tema, bukan warna yang ditulis langsung.

### 7.7 React Query sebagai Jembatan Data

TanStack React Query menjadi satu-satunya jalur antara layar dan server. Istilah sederhananya: *query* adalah cara aplikasi **mengambil** data (misalnya daftar siswa), dan *mutation* adalah cara aplikasi **mengubah** data (misalnya menyimpan nilai atau menghapus jurnal).

> **Instruksi untuk AI Builder:**
> - Komponen dan halaman tidak boleh memanggil server sendiri. Semua lewat query dan mutation milik fitur masing-masing.
> - Setelah mutation berhasil: segarkan data terkait, tampilkan toast berhasil, lalu kembali ke halaman sebelumnya.
> - Jika gagal: tampilkan toast gagal, tetap di form, jangan hapus isian pengguna.
> - Saat memuat tampilkan Loading state, saat kosong tampilkan Empty state, dan nonaktifkan tombol Simpan selama proses berjalan.
> - Pencarian, urutan, halaman, dan filter dari URL ikut menjadi bagian kunci query.

## 8. Catatan Keputusan & Hal Opsional

- Seluruh pembagian fitur MVP, Tahap 2, Tahap 3 (Tahap A–E), dan Tahap 4 — Tugas Online (Tahap A–E) telah disahkan, selesai dibangun, dan melalui pemeriksaan akhir keamanan & kualitas.
- Identitas produk menggunakan nama **Kasiaar** (*Kasiaar - Administrasi Guru*).
- Seluruh keputusan mekanisme akun telah disahkan: masuk lewat satu kolom **Email atau NISN**, akun Admin awal dari *seed* berbasis variabel lingkungan, kata sandi hasil generate tampil satu kali dengan tombol Salin & reset lewat generate ulang, kewajiban ganti kata sandi saat login pertama/setelah reset melalui modal global, serta pemetaan indikator kekuatan kata sandi (0–2 syarat Lemah, 3–4 Sedang, 5 Kuat).
- Pengisian jadwal mengajar dikelola oleh **Admin** (Guru & Kepala Sekolah hanya membaca), dan pola hari masuk sekolah (5 atau 6 hari) diatur Admin di `/pengaturan/sekolah`.
- Pencatatan jurnal baru pada hari libur kalender akademik (`libur_nasional`, `libur_sekolah`) dan akhir pekan disembunyikan form isiannya (bagian 2, 3, dan tombol Simpan) serta ditolak di server; khusus jurnal lama yang sudah ada pada tanggal tersebut tetap dapat dibuka dan diperbaiki.
- Penyeragaman gaya kartu memakai komponen pakai ulang `Card` (padding baku `none`, `sm`, `md`, `lg`) dan `StatCard` di seluruh halaman, serta kontrol akun di bilah samping memakai `SidebarUserDropdown` berdampingan dengan tombol mode gelap dan keluar di tajuk atas.
- Keputusan **Tugas Online (Tahap 4 — Tahap A–E)** telah disahkan: soal mendukung **Pilihan Ganda dan Uraian**, sumber soal dapat **diambil dari Bank Soal maupun ditulis langsung**, berlaku **tenggat waktu (tidak boleh terlambat, 1 kali pengerjaan)**, siswa melihat nilai & kunci jawaban **setelah guru menerbitkan hasil penilaian**, tautan ke asesmen bersifat **opsional**, tampilan pengerjaan siswa di HP memakai **satu soal per layar dengan navigasi nomor soal**, jawaban mendukung **simpan draft otomatis berkala dan tombol Simpan Draft**, serta analisis butir soal Tugas Online di `/analisis-soal` menyertakan **seluruh siswa yang sudah mengumpulkan (`dikumpulkan` dan `sudah_dinilai`)**.
- `[Masalah utama yang ingin diselesaikan — opsional untuk dilengkapi di ringkasan produk]`
