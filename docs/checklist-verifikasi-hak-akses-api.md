# Daftar Periksa Verifikasi Hak Akses Peran API (Kasiaar)

Dokumen ini digunakan untuk melacak dan memverifikasi bahwa **pengecekan hak akses peran dilakukan langsung di server** pada seluruh alamat (*endpoint*) API aplikasi **Kasiaar**, bukan sekadar menyembunyikan menu di layar. Tujuannya adalah memastikan **Admin**, **Kepala Sekolah**, **Guru**, **Wali Kelas**, dan **Siswa** hanya dapat mengakses dan mengubah data yang menjadi haknya.

> **Status Audit Kode Sumber:** Seluruh **134 *endpoint* API pada 20 kelompok modul** (MVP + Tahap 2 Aktif + Tahap 3 Bagian 2 Tahap A–E + Tahap 4 Bagian 3 Tugas Online Tahap A–E) telah diperiksa langsung terhadap kode server (*middleware* autentikasi, validasi Origin lintas-situs global, pengecekan peran, validasi Zod/magic-byte file, pembaruan status atomik, dan penyaringan data di lapisan *service*). Kolom **Uji QA** dibiarkan kosong (`[ ]`) agar penguji dapat mencentangnya saat pengujian manual dengan akun nyata di lingkungan target (lokal / staging / produksi).

---

## Panduan Singkat Membaca Tabel

### Penjelasan Kode HTTP yang Diharapkan
- **`200` / `201` (Berhasil):** Permintaan diizinkan dan diproses oleh server (`201` berarti data baru berhasil dibuat).
- **`401` (*Unauthorized* — Belum Login):** Permintaan ditolak karena pengguna belum masuk atau sesi login sudah berakhir.
- **`403` (*Forbidden* — Ditolak Hak Akses):** Pengguna sudah masuk, tetapi perannya tidak berwenang, belum mengganti kata sandi awal, atau mencoba mengakses data milik pengguna lain.
- **`404` (*Not Found* — Tidak Ditemukan):** Data dengan ID yang diminta tidak ada di database.

### Legenda Penanda di Matriks Peran
- `✅ 200` / `✅ 201` — Diizinkan penuh sesuai fungsi *endpoint*.
- `👁️ 200` — Diizinkan **hanya membaca** (*read-only*, semua data sekolah).
- `🔒 200` — Diizinkan **terbatas milik sendiri** (disaring otomatis di server berdasarkan akun/penugasan/NISN; mencoba mengakses ID milik orang lain ditolak `403`).
- `🚫 403` — Ditolak di server karena peran tidak berwenang.
- `⛔ 401` — Ditolak di server karena tidak ada sesi login.

> **Catatan tentang Wali Kelas:** Di Kasiaar, **Wali Kelas bukan peran akun terpisah**, melainkan pengguna dengan peran akun `guru` yang tercatat pada kolom wali kelas (`homeroom_teacher_id`) di tabel kelas pada tahun ajaran aktif. Karena itu, hak akses dasar Wali Kelas mengikuti `Guru`, ditambah akses baca khusus di `/api/kelas-perwalian` dan cakupan kelas perwalian pada rekap/ekspor presensi.

---

## 1. Daftar Periksa Penjaga Global (*Global Gatekeepers*)

Lapisan penjaga berikut berlaku lintas modul sebelum *endpoint* fitur dijalankan:

| No | Skenario Pengaman Global | Respons Diharapkan | Audit Kode | Uji QA |
| :-: | --- | --- | :-: | :-: |
| G-1 | Mengakses endpoint API terproteksi mana pun tanpa cookie sesi login | `401 UNAUTHORIZED` | Terverifikasi (`requireAuth`) | [ ] |
| G-2 | Pengguna dengan status wajib ganti kata sandi (`mustChangePassword = true`) mencoba memanggil API fitur (selain ganti kata sandi & keluar) | `403 PASSWORD_CHANGE_REQUIRED` | Terverifikasi (`requirePasswordReady`) | [ ] |
| G-3 | Pengguna dengan status `mustChangePassword = true` memanggil `POST /api/autentikasi/ganti-kata-sandi` | `200` (sandi berubah & status wajib ganti dimatikan) | Terverifikasi | [ ] |
| G-4 | Siapa pun (tanpa login maupun sudah login) mencoba mendaftar mandiri ke `POST /api/auth/sign-up/email` atau jalur `/api/auth/sign-up/*` | `403 FORBIDDEN` | Terverifikasi (diblokir di router & Better Auth) | [ ] |
| G-5 | Mengakses halaman uji pengembangan `/uji-komponen` yang sudah dihapus | `404` | Terverifikasi | [ ] |
| G-6 | Mengirim permintaan mutasi (`POST`/`PUT`/`PATCH`/`DELETE`) ke endpoint `/api/*` dengan header `Origin` dari situs asing | `403 ORIGIN_NOT_ALLOWED` | Terverifikasi (validasi Origin global di `server/app.ts`) | [ ] |

---

## 2. Matriks Verifikasi Hak Akses per Modul API

### Modul 1: Kesehatan Sistem & Autentikasi (`/api/kesehatan`, `/api/auth/*`, `/api/autentikasi/*`)

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/kesehatan` | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 *(`{ ok }` saja)* | Terverifikasi | [ ] |
| `GET /api/kesehatan/diagnostik` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `ALL /api/auth/sign-up/*` | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | Terverifikasi | [ ] |
| `GET /api/autentikasi/sesi` | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 *(session: null)* | Terverifikasi | [ ] |
| `POST /api/autentikasi/masuk` | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 *(NISN)* | ✅ 200 / 401 / 429 | Terverifikasi | [ ] |
| `POST /api/autentikasi/ganti-kata-sandi` | 🔒 200 | 🔒 200 | 🔒 200 | 🔒 200 | 🔒 200 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/autentikasi/keluar` | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 | ✅ 200 | Terverifikasi | [ ] |
| `GET /api/autentikasi/cek-peran-admin` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/audit-log` | ✅ 200 | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 2: Pengaturan Sekolah & Tahun Ajaran (`/api/pengaturan/*`)

Seluruh *endpoint* modul ini dijaga ketat oleh `requireAuth` + `requirePasswordReady` + `requireRole(ADMIN)`.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/pengaturan/sekolah` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/pengaturan/sekolah` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/pengaturan/penilaian` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/pengaturan/presensi` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/pengaturan/unggah-file` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/pengaturan/tahun-ajaran` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/pengaturan/tahun-ajaran` | ✅ 201 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/pengaturan/tahun-ajaran/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PATCH /api/pengaturan/tahun-ajaran/:id/aktifkan` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/pengaturan/tahun-ajaran/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 3: Manajemen Akun Pengguna (`/api/pengaturan/pengguna/*`)

Seluruh *endpoint* modul ini dijaga oleh `requireAuth` + `requirePasswordReady` + `requireRole(ADMIN)`.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/pengaturan/pengguna` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/pengaturan/pengguna` | ✅ 201 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/pengaturan/pengguna/:id/generate-ulang-kata-sandi` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 4: Pengaturan Kategori Penilaian (`/api/pengaturan/kategori-penilaian`)

Khusus Guru pengampu (termasuk Wali Kelas untuk mata pelajaran yang diampunya). Total bobot kategori wajib 100% dan diperiksa ulang di server.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/pengaturan/kategori-penilaian` | 🚫 403 | 🚫 403 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/pengaturan/kategori-penilaian` | 🚫 403 | 🚫 403 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 5: Data Dasar (`/api/data-dasar/*`)

Admin memiliki akses baca & kelola penuh; Kepala Sekolah hanya boleh membaca (`GET`); Guru, Wali Kelas, dan Siswa ditolak di semua *endpoint* Data Dasar.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/data-dasar/opsi` | ✅ 200 | 👁️ 200 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/data-dasar/kelas` | ✅ 200 | 👁️ 200 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/data-dasar/kelas` | ✅ 201 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/data-dasar/kelas/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/data-dasar/kelas/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/data-dasar/siswa` | ✅ 200 | 👁️ 200 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/data-dasar/siswa` | ✅ 201 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/data-dasar/siswa/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/data-dasar/siswa/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/data-dasar/siswa/:id/buat-akun` | ✅ 201 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/data-dasar/siswa/:id/generate-ulang-kata-sandi` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/data-dasar/mata-pelajaran` | ✅ 200 | 👁️ 200 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/data-dasar/mata-pelajaran` | ✅ 201 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/data-dasar/mata-pelajaran/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/data-dasar/mata-pelajaran/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/data-dasar/penugasan-mengajar` | ✅ 200 | 👁️ 200 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/data-dasar/penugasan-mengajar` | ✅ 201 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/data-dasar/penugasan-mengajar/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/data-dasar/penugasan-mengajar/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 6: Jadwal Mengajar (`/api/jadwal-mengajar/*`)

Sesuai keputusan Project Owner, **hanya Admin** yang dapat menambah, mengubah, dan menghapus jadwal; Guru hanya melihat jadwal mengajarnya sendiri.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/jadwal-mengajar/opsi` | ✅ 200 | 👁️ 200 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/jadwal-mengajar` | ✅ 200 | 👁️ 200 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/jadwal-mengajar` | ✅ 201 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/jadwal-mengajar/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/jadwal-mengajar/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 7: Jurnal Mengajar & Simpan Presensi Atomik (`/api/jurnal-mengajar/*`)

Admin dan Kepala Sekolah hanya dapat membaca semua jurnal; hanya Guru pemilik penugasan mengajar yang dapat mencatat, mengubah, dan menghapus jurnal beserta presensi pertemuannya.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/jurnal-mengajar/opsi` | 👁️ 200 | 👁️ 200 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/jurnal-mengajar` | 👁️ 200 | 👁️ 200 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/jurnal-mengajar/:id` | 👁️ 200 | 👁️ 200 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/jurnal-mengajar/persiapan` | 🚫 403 | 🚫 403 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/jurnal-mengajar/simpan` | 🚫 403 | 🚫 403 | 🔒 201/200 | 🔒 201/200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/jurnal-mengajar/:id` | 🚫 403 | 🚫 403 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 8: Rekap Presensi (`/api/presensi`)

Seluruh peran yang login boleh membaca rekap presensi, namun cakupan datanya dikunci di server (Siswa hanya presensi miliknya berdasarkan NISN).

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/presensi` | 👁️ 200 | 👁️ 200 | 🔒 200 *(mapel diampu)* | 🔒 200 *(diampu + kelas wali)* | 🔒 200 *(NISN sendiri)* | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 9: Penilaian & Asesmen (`/api/nilai/*`)

Admin dan Kepala Sekolah hanya membaca; hanya Guru pemilik penugasan yang dapat membuat/mengubah/menghapus asesmen dan menginput nilai siswa; Siswa hanya membaca nilai pribadinya sendiri.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/nilai` | 👁️ 200 | 👁️ 200 | 🔒 200 | 🔒 200 | 🔒 200 *(NISN sendiri)* | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/nilai/asesmen/:id` | 👁️ 200 *(canEdit: false)* | 👁️ 200 *(canEdit: false)* | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/nilai/asesmen` | 🚫 403 | 🚫 403 | 🔒 201 | 🔒 201 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/nilai/asesmen/:id` | 🚫 403 | 🚫 403 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/nilai/asesmen/:id` | 🚫 403 | 🚫 403 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/nilai/asesmen/:id/nilai-siswa` | 🚫 403 | 🚫 403 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 10: Kelas Perwalian (`/api/kelas-perwalian`)

Khusus Guru yang tercatat sebagai Wali Kelas di tahun ajaran aktif (**hanya membaca** rekap nilai & presensi seluruh mata pelajaran di kelas perwaliannya).

| Metode & Endpoint | Admin | Kepala Sekolah | Guru *(Non-Wali)* | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/kelas-perwalian` | 🚫 403 | 🚫 403 | 🚫 403 | 🔒 200 *(hanya kelas wali)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 11: Dasbor, Target Pertemuan & Ekspor Laporan PDF/Excel (`/api/dasbor/*`, `/api/ekspor/*`)

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/dasbor` | ✅ 200 *(ringkasan admin)* | ✅ 200 *(kelengkapan + progres semua guru)* | 🔒 200 *(jadwal + grafik + progres sendiri)* | 🔒 200 *(jadwal + grafik + progres sendiri)* | 🔒 200 *(ringkasan pribadi)* | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/dasbor/target-pertemuan` | 🚫 403 | 🚫 403 | 🔒 200 *(penugasan sendiri)* | 🔒 200 *(penugasan sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/ekspor/jurnal-mengajar` | 👁️ 200 | 👁️ 200 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/ekspor/presensi` | 👁️ 200 | 👁️ 200 | 🔒 200 *(kelas diampu)* | 🔒 200 *(diampu + kelas wali)* | 🔒 200 *(NISN sendiri)* | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/ekspor/nilai` | 👁️ 200 | 👁️ 200 | 🔒 200 *(penugasan sendiri)* | 🔒 200 *(penugasan sendiri)* | 🔒 200 *(NISN sendiri)* | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/ekspor/kisi-kisi` | 🚫 403 | 👁️ 200 | 🔒 200 *(kisi-kisi sendiri)* | 🔒 200 *(kisi-kisi sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/ekspor/supervisi` | 👁️ 200 | 👁️ 200 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 12: Catatan Sikap & Konseling (`/api/catatan-sikap/*`)

Seluruh *endpoint* modul ini memblokir **Admin** dan **Siswa** (`403 FORBIDDEN`). Guru hanya dapat mencatat siswa di kelas yang ia ampu serta mengubah/menghapus catatan buatannya sendiri; Wali Kelas hanya membaca tambahan catatan siswa kelas perwaliannya; Kepala Sekolah hanya membaca seluruh catatan.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru *(Non-Wali)* | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/catatan-sikap/opsi` | 🚫 403 | 👁️ 200 | 🔒 200 *(siswa kelas diampu)* | 🔒 200 *(opsi kelas wali + diampu)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/catatan-sikap` | 🚫 403 | 👁️ 200 | 🔒 200 *(hanya catatan sendiri)* | 🔒 200 *(sendiri + kelas wali)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/catatan-sikap/:id` | 🚫 403 | 👁️ 200 | 🔒 200 *(hanya catatan sendiri)* | 🔒 200 *(sendiri + kelas wali)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/catatan-sikap` | 🚫 403 | 🚫 403 | 🔒 201 *(siswa kelas diampu)* | 🔒 201 *(siswa kelas diampu)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/catatan-sikap/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(hanya milik sendiri)* | 🔒 200 *(hanya milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/catatan-sikap/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(hanya milik sendiri)* | 🔒 200 *(hanya milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 13: Kalender Akademik & Kelola Libur (`/api/kalender-akademik`, `/api/pengaturan/kalender-akademik/*`)

Tampilan baca-saja dan perhitungan hari efektif dapat diakses semua peran yang sudah login; tambah, ubah, dan hapus agenda kalender khusus **Admin**.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/kalender-akademik` | 👁️ 200 | 👁️ 200 | 👁️ 200 | 👁️ 200 | 👁️ 200 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/pengaturan/kalender-akademik` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/pengaturan/kalender-akademik` | ✅ 201 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/pengaturan/kalender-akademik/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/pengaturan/kalender-akademik/:id` | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 14: Bank Materi Ajar (`/api/bank-materi/*`)

Sesuai keputusan Project Owner: **Guru, Kepala Sekolah, dan Siswa** boleh membaca dan mengunduh materi; **Admin ditolak (`403`)**; hanya **Guru** pemilik materi yang boleh menambah, mengubah, dan menghapus materinya sendiri.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/bank-materi/opsi` | 🚫 403 | 👁️ 200 | ✅ 200 | ✅ 200 | 👁️ 200 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/bank-materi` | 🚫 403 | 👁️ 200 | ✅ 200 | ✅ 200 | 👁️ 200 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/bank-materi/:id/unduh` | 🚫 403 | 👁️ 200 | ✅ 200 | ✅ 200 | 👁️ 200 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/bank-materi` | 🚫 403 | 🚫 403 | 🔒 201 | 🔒 201 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/bank-materi/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/bank-materi/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 15: Perangkat Ajar — CP/ATP, Modul Ajar, Prota & Prosem (`/api/perangkat-ajar/*`)

Sesuai keputusan Project Owner: hanya **Guru** (penugasan miliknya sendiri) dan **Kepala Sekolah** (membaca semua & me-review: setujui / kembalikan ke draft). **Admin** dan **Siswa** ditolak (`403 FORBIDDEN`). Dokumen berstatus `disetujui` terkunci dari ubah/hapus guru hingga dikembalikan ke `draft` oleh Kepala Sekolah. Khusus Prota & Prosem, `/opsi` menghitung otomatis hari efektif dari Kalender Akademik dan saran JP dari Jadwal Mengajar di server.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/perangkat-ajar/opsi` | 🚫 403 | 👁️ 200 | ✅ 200 | ✅ 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/perangkat-ajar` | 🚫 403 | 👁️ 200 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/perangkat-ajar/:id` | 🚫 403 | 👁️ 200 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/perangkat-ajar/:id/unduh` | 🚫 403 | 👁️ 200 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/perangkat-ajar` | 🚫 403 | 🚫 403 | 🔒 201 *(penugasan sendiri)* | 🔒 201 *(penugasan sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/perangkat-ajar/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri & draft)* | 🔒 200 *(milik sendiri & draft)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/perangkat-ajar/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri & draft)* | 🔒 200 *(milik sendiri & draft)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/perangkat-ajar/:id/ajukan` | 🚫 403 | 🚫 403 | 🔒 200 *(draft → menunggu_review)* | 🔒 200 *(draft → menunggu_review)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/perangkat-ajar/:id/tarik-draft` | 🚫 403 | 🚫 403 | 🔒 200 *(menunggu_review → draft)* | 🔒 200 *(menunggu_review → draft)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/perangkat-ajar/:id/review` | 🚫 403 | ✅ 200 *(setujui / kembalikan draft)* | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 16: Bank Soal & Kisi-Kisi (`/api/bank-soal/*`)

Khusus **Guru** (mengelola butir soal dan kisi-kisi milik penugasannya sendiri) dan **Kepala Sekolah** (hanya membaca). **Admin** dan **Siswa** ditolak (`403 FORBIDDEN`) pada seluruh *endpoint* Bank Soal dan Kisi-Kisi.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/bank-soal/opsi` | 🚫 403 | 👁️ 200 | ✅ 200 | ✅ 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/bank-soal` | 🚫 403 | 👁️ 200 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/bank-soal/:id` | 🚫 403 | 👁️ 200 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/bank-soal` | 🚫 403 | 🚫 403 | 🔒 201 *(penugasan sendiri)* | 🔒 201 *(penugasan sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/bank-soal/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/bank-soal/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/bank-soal/kisi-kisi` | 🚫 403 | 👁️ 200 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/bank-soal/kisi-kisi/:id` | 🚫 403 | 👁️ 200 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/bank-soal/kisi-kisi` | 🚫 403 | 🚫 403 | 🔒 201 *(penugasan sendiri)* | 🔒 201 *(penugasan sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/bank-soal/kisi-kisi/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/bank-soal/kisi-kisi/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 17: Analisis Butir Soal, Remedial & Pengayaan (`/api/analisis-soal/*`)

**Guru** mengelola daftar butir dan skor per butir untuk asesmen miliknya sendiri; **Kepala Sekolah** dan **Admin** hanya membaca; **Siswa** ditolak (`403 FORBIDDEN`) pada seluruh *endpoint* analisis butir soal.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/analisis-soal/opsi` | 👁️ 200 | 👁️ 200 | 🔒 200 *(asesmen & tugas sendiri)* | 🔒 200 *(asesmen & tugas sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/analisis-soal/tugas/:onlineAssignmentId` | 👁️ 200 | 👁️ 200 | 🔒 200 *(tugas terbit sendiri)* | 🔒 200 *(tugas terbit sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/analisis-soal/:assessmentId` | 👁️ 200 | 👁️ 200 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/analisis-soal/:assessmentId/butir` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/analisis-soal/:assessmentId/impor-kisi-kisi` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/analisis-soal/:assessmentId/skor` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/analisis-soal/:assessmentId/butir` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 18: Supervisi Digital Kepala Sekolah (`/api/supervisi/*`)

**Kepala Sekolah** memantau kelengkapan administrasi per guru (tanpa skor kinerja) dan menjadi satu-satunya peran yang boleh membuka detail serta menyetujui/mengembalikan perangkat ajar (tercatat di `catatan_supervisi`). **Admin** hanya membaca ringkasan kelengkapan dan mengekspor laporan; **Guru** dan **Siswa** ditolak (`403 FORBIDDEN`).

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/supervisi` | 👁️ 200 *(isReadOnly: true)* | ✅ 200 *(canReview: true)* | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/supervisi/dokumen/:id` | 🚫 403 | ✅ 200 | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/supervisi/dokumen/:id/review` | 🚫 403 | ✅ 200 *(setujui / kembalikan draft)* | 🚫 403 | 🚫 403 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 19: Tugas Online — Kelola & Penilaian (`/api/tugas/*`)

**Guru pengampu** mengelola penuh tugas, penilaian uraian, pengiriman nilai ke asesmen terhubung (dengan konfirmasi timpa), dan penerbitan hasil untuk penugasannya sendiri. **Wali Kelas** hanya membaca tugas & hasil lintas mapel di kelas perwaliannya; **Kepala Sekolah** dan **Admin** hanya membaca; **Siswa** ditolak (`403 FORBIDDEN`). Seluruh respons membawa header `Cache-Control: no-store`.

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/tugas/opsi` | 👁️ 200 | 👁️ 200 | 🔒 200 | 🔒 200 | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/tugas/butir-soal` | 🚫 403 | 🚫 403 | 🔒 200 *(Bank Soal sendiri)* | 🔒 200 *(Bank Soal sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/tugas` | 👁️ 200 | 👁️ 200 | 🔒 200 *(sendiri)* | 🔒 200 *(sendiri + kelas wali)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/tugas/:id` | 👁️ 200 | 👁️ 200 | 🔒 200 *(sendiri)* | 🔒 200 *(sendiri + kelas wali)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/tugas` | 🚫 403 | 🚫 403 | 🔒 201 *(penugasan sendiri)* | 🔒 201 *(penugasan sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/tugas/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/tugas/:id/terbitkan` | 🚫 403 | 🚫 403 | 🔒 200 *(milik sendiri)* | 🔒 200 *(milik sendiri)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/tugas/:id/tarik-draft` | 🚫 403 | 🚫 403 | 🔒 200 *(belum dikerjakan)* | 🔒 200 *(belum dikerjakan)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `DELETE /api/tugas/:id` | 🚫 403 | 🚫 403 | 🔒 200 *(belum dikerjakan)* | 🔒 200 *(belum dikerjakan)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/tugas/:id/pengerjaan` | 👁️ 200 | 👁️ 200 | 🔒 200 *(sendiri)* | 🔒 200 *(sendiri + kelas wali)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/tugas/:id/pengerjaan/:attemptId` | 👁️ 200 | 👁️ 200 | 🔒 200 *(sendiri)* | 🔒 200 *(sendiri + kelas wali)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/tugas/:id/pengerjaan/:attemptId/nilai` | 🚫 403 | 🚫 403 | 🔒 200 *(pengampu saja)* | 🔒 200 *(pengampu saja)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/tugas/:id/kirim-nilai` | 🚫 403 | 🚫 403 | 🔒 200 *(pengampu saja)* | 🔒 200 *(pengampu saja)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/tugas/:id/terbitkan-hasil` | 🚫 403 | 🚫 403 | 🔒 200 *(pengampu saja)* | 🔒 200 *(pengampu saja)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/tugas/:id/tarik-hasil` | 🚫 403 | 🚫 403 | 🔒 200 *(pengampu saja)* | 🔒 200 *(pengampu saja)* | 🚫 403 | ⛔ 401 | Terverifikasi | [ ] |

---

### Modul 20: Tugas Online — Pengerjaan Siswa (`/api/tugas-saya/*`)

Khusus peran **Siswa** (diikat ke identitas siswa dari sesi login di server, hanya tugas berstatus `terbit` untuk kelasnya, jam buka/tenggat dihitung di server, validasi Zod maks. 10.000 karakter/uraian, pembaruan status atomik anti-duplikasi & anti-bentrok autosave, `Cache-Control: no-store`, serta kunci jawaban & nilai tidak pernah dikirim sebelum hasil diterbitkan guru).

| Metode & Endpoint | Admin | Kepala Sekolah | Guru | Wali Kelas | Siswa | Tanpa Login | Audit Kode | Uji QA |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /api/tugas-saya` | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | 🔒 200 *(tugas terbit kelas sendiri)* | ⛔ 401 | Terverifikasi | [ ] |
| `GET /api/tugas-saya/:id` | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | 🔒 200 *(tanpa kunci sebelum hasil terbit)* | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/tugas-saya/:id/mulai` | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | 🔒 200 *(idempoten, cek jam server)* | ⛔ 401 | Terverifikasi | [ ] |
| `PUT /api/tugas-saya/:id/draft` | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | 🔒 200 *(atomik, maks. 10.000 kar)* | ⛔ 401 | Terverifikasi | [ ] |
| `POST /api/tugas-saya/:id/kumpulkan` | 🚫 403 | 🚫 403 | 🚫 403 | 🚫 403 | 🔒 200 *(1x atomik, tolak terlambat)* | ⛔ 401 | Terverifikasi | [ ] |

---

## 3. Daftar Periksa Isolasi Kepemilikan Data (*Row-Level Ownership*)

Bagian ini memverifikasi bahwa meskipun sebuah *endpoint* mengizinkan peran tertentu (`200`), server tetap menolak atau menyaring secara ketat bila pengguna mencoba mengintip atau mengubah data milik pengguna lain pada peran yang sama.

| ID Uji | Aktor Uji | Skenario Percobaan Pelanggaran Akses | Respons Server yang Diharapkan | Audit Kode | Uji QA |
| :-: | --- | --- | --- | :-: | :-: |
| ISO-01 | **Guru A** | Memanggil `GET /api/jadwal-mengajar?teacherId=<ID_Guru_B>` | Server mengabaikan `teacherId` Guru B dan hanya mengembalikan jadwal milik Guru A | Terverifikasi | [ ] |
| ISO-02 | **Guru A** | Memanggil `GET /api/jurnal-mengajar?teacherId=<ID_Guru_B>` | Hanya mengembalikan jurnal milik Guru A (data Guru B tidak muncul) | Terverifikasi | [ ] |
| ISO-03 | **Guru A** | Membuka detail, menyiapkan form, menyimpan, atau menghapus jurnal milik Guru B (`GET/DELETE /api/jurnal-mengajar/:id`, `GET /persiapan`, `POST /simpan`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-04 | **Guru A** | Mengubah kategori penilaian untuk penugasan mengajar milik Guru B (`PUT /api/pengaturan/kategori-penilaian`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-05 | **Guru A** | Membaca detail, mengubah, menghapus, atau menginput nilai pada asesmen milik Guru B (`GET/PUT/DELETE /api/nilai/asesmen/:id`, `PUT .../nilai-siswa`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-06 | **Guru A** | Mencoba mengekspor PDF/Excel jurnal, presensi, atau nilai dengan memasukkan `subjectAssignmentId` / `teacherId` milik Guru B (`/api/ekspor/*`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-07 | **Guru Non-Wali** | Mengakses `GET /api/kelas-perwalian` padahal tidak ditetapkan sebagai wali kelas di kelas mana pun | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-08 | **Wali Kelas X** | Mengakses `GET /api/kelas-perwalian?classId=<ID_Kelas_Wali_Y>` | `403 FORBIDDEN_HOMEROOM_CLASS` | Terverifikasi | [ ] |
| ISO-09 | **Siswa A** | Mengakses `GET /api/presensi` atau `GET /api/ekspor/presensi` sambil menambahkan filter `search=<Nama_Siswa_B>` atau `classId=<Kelas_Lain>` | Hanya menampilkan/mengekspor data milik Siswa A sendiri (berdasarkan NISN sesi aktif); data Siswa B tidak pernah muncul | Terverifikasi | [ ] |
| ISO-10 | **Siswa A** | Mengakses `GET /api/nilai` atau `GET /api/ekspor/nilai` sambil mencoba filter `classId`/`subjectAssignmentId` milik kelas lain | Hanya menampilkan/mengekspor nilai milik Siswa A sendiri (berdasarkan NISN sesi aktif) | Terverifikasi | [ ] |
| ISO-11 | **Siswa A** | Mencoba membuka detail asesmen kelas (`GET /api/nilai/asesmen/:id`) untuk melihat daftar nilai teman sekelas | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-12 | **Siswa A** | Mencoba mengakses `GET /api/dasbor` | Hanya menerima ringkasan presensi & nilai milik Siswa A (bukan data kelas atau guru) | Terverifikasi | [ ] |
| ISO-13 | **Admin** | Mencoba me-reset/generate ulang kata sandi akunnya sendiri lewat `POST /api/pengaturan/pengguna/:id_sendiri/generate-ulang-kata-sandi` | Ditolak oleh server (`400`) agar Admin tidak mengunci diri sendiri; ganti sandi pribadi lewat `/pengaturan/akun` | Terverifikasi | [ ] |
| ISO-14 | **Guru B (Non-Wali)** | Mencoba membaca, mengubah, atau menghapus catatan sikap/konseling buatan **Guru A** (`GET/PUT/DELETE /api/catatan-sikap/:id`) atau melihat di daftar | `403 FORBIDDEN` pada detail/ubah/hapus dan tidak pernah muncul di `GET /api/catatan-sikap` | Terverifikasi | [ ] |
| ISO-15 | **Guru A** | Mengirim `POST /api/catatan-sikap` untuk siswa di kelas yang **tidak** ia ampu | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-16 | **Guru A** | Mencoba mengubah atau menghapus materi ajar milik **Guru B** (`PUT/DELETE /api/bank-materi/:id`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-17 | **Guru A** | Mengirim `PUT /api/dasbor/target-pertemuan` berisi `subjectAssignmentId` milik **Guru B** | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-18 | **Guru A** | Mengunggah file palsu (misalnya HTML/EXE dinamai `.pdf`), ekstensi terlarang, atau file di atas **4 MB** ke `POST /api/bank-materi` | `400 INVALID_FILE_TYPE` / `400 FILE_TOO_LARGE` (diperiksa magic bytes & ukuran di server) | Terverifikasi | [ ] |
| ISO-19 | **Guru A** | Membaca, mengunduh lampiran, mengubah, mengajukan, menarik, atau menghapus perangkat ajar milik **Guru B** (`/api/perangkat-ajar/:id*`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-20 | **Guru A** | Mencoba mengubah, menarik ke draft, atau menghapus perangkat ajar miliknya yang sudah berstatus **`disetujui`** (`PUT/DELETE /api/perangkat-ajar/:id`, `POST .../tarik-draft`) | `409 DOCUMENT_LOCKED` (terkunci sampai dikembalikan ke draft oleh Kepala Sekolah) | Terverifikasi | [ ] |
| ISO-21 | **Guru A** | Mencoba menyetujui sendiri perangkat ajarnya lewat `POST /api/perangkat-ajar/:id/review` | `403 FORBIDDEN` (khusus Kepala Sekolah) | Terverifikasi | [ ] |
| ISO-22 | **Guru A** | Menautkan `teachingDocumentId` milik **Guru B** atau berjenis `cp_atp` saat menyimpan Jurnal Mengajar (`POST /api/jurnal-mengajar/simpan`) | `403 FORBIDDEN` (beda penugasan) / `400 INVALID_TEACHING_DOCUMENT_TYPE` (bukan Modul Ajar) | Terverifikasi | [ ] |
| ISO-23 | **Guru A** | Membaca, mengubah, atau menghapus butir soal maupun kisi-kisi milik **Guru B** (`/api/bank-soal/:id`, `/api/bank-soal/kisi-kisi/:id`, `/api/ekspor/kisi-kisi`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-24 | **Siswa A / Admin** | Mencoba membuka daftar atau detail Bank Soal dan Kisi-Kisi (`/api/bank-soal*`, `/api/ekspor/kisi-kisi`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-25 | **Guru A** | Membaca, mengatur butir, mengimpor kisi-kisi, menyimpan skor butir, atau mereset analisis pada asesmen milik **Guru B** (`/api/analisis-soal/:assessmentId*`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-26 | **Siswa A** | Mencoba membuka halaman atau API Analisis Butir Soal (`/api/analisis-soal*`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-27 | **Admin / Kepala Sekolah** | Mencoba mengubah butir soal atau menginput skor analisis di `/api/analisis-soal/:assessmentId/*` | `403 FORBIDDEN` (hanya membaca) | Terverifikasi | [ ] |
| ISO-28 | **Admin** | Mencoba membuka detail atau menyetujui/mengembalikan perangkat ajar di `/api/supervisi/dokumen/:id*` atau `/api/perangkat-ajar/:id/review` | `403 FORBIDDEN` (khusus Kepala Sekolah) | Terverifikasi | [ ] |
| ISO-29 | **Guru A / Siswa A** | Mencoba membuka `/api/supervisi*` atau mengekspor `/api/ekspor/supervisi` | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-30 | **Siswa A** | Mencoba membuka, memulai, menyimpan draft, atau mengumpulkan tugas milik **kelas lain** (`GET/POST/PUT /api/tugas-saya/:id*`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-31 | **Siswa A** | Mencoba membuka atau mengerjakan tugas berstatus **`draft`** milik kelasnya sendiri (`/api/tugas-saya/:id*`) | `404 NOT_FOUND` (keberadaan draft tidak dibocorkan) | Terverifikasi | [ ] |
| ISO-32 | **Siswa A** | Memeriksa respons mentah JSON `GET /api/tugas-saya`, `GET /api/tugas-saya/:id`, dan `POST /api/tugas-saya/:id/kumpulkan` sebelum hasil diterbitkan guru | Tidak mengandung `answerKey`, `scoringRubric`, `awardedScore`, `teacherNotes`, maupun `totalScore` | Terverifikasi | [ ] |
| ISO-33 | **Siswa A** | Mengirim `PUT /api/tugas-saya/:id/draft` atau `POST /api/tugas-saya/:id/kumpulkan` setelah melewati jam tenggat server (meski jam perangkat dimundurkan) | `409 ASSIGNMENT_PAST_DUE` | Terverifikasi | [ ] |
| ISO-34 | **Siswa A** | Menekan Kumpulkan berulang kali atau mengirim `PUT /draft` bersamaan saat `POST /kumpulkan` sedang berjalan | Hanya terbentuk 1 baris unik `pengerjaan_tugas`; permintaan kedua & autosave susulan ditolak `409 ALREADY_SUBMITTED` tanpa menimpa jawaban | Terverifikasi | [ ] |
| ISO-35 | **Siswa A** | Mengirim jawaban uraian melebihi 10.000 karakter, pilihan PG di luar opsi soal, atau `questionId` milik tugas lain | `400` (ditolak Zod & validasi soal di server) | Terverifikasi | [ ] |
| ISO-36 | **Guru A (Non-Wali)** | Mencoba membaca, mengubah, menilai, mengirim nilai, atau menerbitkan hasil Tugas Online milik **Guru B** (`/api/tugas/:id*`, `/api/analisis-soal/tugas/:id`) | `403 FORBIDDEN` | Terverifikasi | [ ] |
| ISO-37 | **Wali Kelas / Admin / Kepala Sekolah** | Mencoba mengubah nilai uraian (`PUT .../nilai`), mengirim nilai (`POST .../kirim-nilai`), atau menerbitkan hasil (`POST .../terbitkan-hasil`) Tugas Online | `403 FORBIDDEN` (hanya membaca) | Terverifikasi | [ ] |

---

## 4. Cara Menjalankan Pengujian Manual (QA)

Untuk mencentang kolom **Uji QA** sebelum penayangan ke sekolah:

1. **Siapkan 6 Akun Uji:**
   - 1 akun **Admin** (dari skrip `npm run db:seed`, sudah ganti kata sandi).
   - 1 akun **Kepala Sekolah**.
   - 2 akun **Guru** (misalnya **Guru A** yang ditetapkan sebagai **Wali Kelas VII-A**, dan **Guru B** yang **bukan** wali kelas) dengan masing-masing memiliki penugasan mengajar, jurnal, nilai, catatan sikap/konseling, materi ajar, perangkat ajar, bank soal, dan tugas online.
   - 2 akun **Siswa** (**Siswa A** di kelas VII-A dan **Siswa B** di kelas berbeda atau sama) yang masuk memakai **NISN**.
   - 1 akun baru yang **belum mengganti kata sandi awal** untuk menguji skenario `G-2` dan `G-3`.
2. **Uji Tanpa Login:** Buka jendela penyamaran (*Incognito/Private*) lalu akses alamat API terproteksi (misalnya `/api/dasbor`, `/api/pengaturan/sekolah`, `/api/nilai`, `/api/tugas`, `/api/tugas-saya`, `/api/analisis-soal/opsi`, `/api/ekspor/nilai?format=pdf`) — pastikan seluruhnya mengembalikan **`401`**.
3. **Uji Lintas Peran:** Masuk bergantian memakai setiap akun uji, lalu gunakan tab *Network* pada *Developer Tools* browser (atau *HTTP client* seperti curl/Hoppscotch dengan cookie sesi masing-masing akun) untuk memastikan permintaan di luar wewenang mengembalikan **`403`** dan bukan sekadar tersembunyi di tampilan.
4. **Uji Isolasi Kepemilikan (`ISO-01` s.d. `ISO-37`):** Salin ID penugasan, ID jurnal, ID asesmen, ID tugas online, atau ID kelas milik pengguna/kelas lain, lalu coba kirimkan menggunakan sesi login yang berbeda. Pastikan seluruhnya ditolak **`403`** / **`404`** / **`409`** atau tersaring ketat pada data pribadi, dan periksa respons jaringan Siswa bahwa kunci jawaban tidak pernah muncul sebelum hasil diterbitkan.

---

## 5. Catatan Hasil Verifikasi (*QA Sign-Off*)

| Tanggal | Penguji | Lingkungan (Lokal / Staging / Produksi) | Modul Diuji | Temuan / Catatan | Status |
| --- | --- | --- | --- | --- | --- |
| _YYYY-MM-DD_ | _Nama Penguji_ | _Contoh: Staging Vercel_ | _Seluruh Modul 1–20 & ISO 01–37_ | _Belum ada temuan / jelaskan jika ada_ | _Lulus / Perlu Perbaikan_ |
