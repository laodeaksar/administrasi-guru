# Peninjauan Dependensi & Panduan QA Staging (Fase 3.2 & 3.3)

Dokumen ini merangkum hasil peninjauan pustaka (*dependencies*) aplikasi **Kasiaar** serta daftar pemeriksaan manual di lingkungan uji (*staging*) sebelum data siswa sungguhan dimasukkan.

---

## 1. Hasil Peninjauan Dependensi (`npm audit` — 15 Desember 2026)

Pemeriksaan dilakukan terhadap seluruh **638 paket** (403 paket produksi dan 209 paket pengembangan). **Tidak ditemukan kerentanan tingkat Kritis (*Critical*).**

| Paket | Tingkat Risiko | Sumber Masalah | Dampak Nyata di Kasiaar | Status & Mitigasi |
| --- | :-: | --- | --- | --- |
| `exceljs` (`4.4.0`) | Tinggi (*High*) | `unzipper <= 0.12.4` (celah *Zip Slip* saat membuka file ZIP/Excel), `uuid < 11.1.1`, `glob <= 14.0.5` | **Tidak terpicu di Kasiaar.** Kasiaar hanya memakai `exceljs` untuk **membuat/mengekspor** file Excel (`.xlsx.writeBuffer()`), dan **tidak pernah** membaca atau mem-parsing file Excel unggahan pengguna. | Dimonitor via Dependabot & dikunci dengan tes anti-regresi otomatis di `tests/upload-and-domain-security.test.ts` (gagal CI jika ada kode yang memanggil `readFile`/`load`). Jangan menjalankan `npm audit fix --force` karena akan menurunkan versi ke `1.7.0` yang rusak. |
| `drizzle-kit` (`0.31.11`) | Sedang (*Moderate*) | `esbuild <= 0.24.2` (server dev lokal) | **Tidak berjalan di produksi.** `drizzle-kit` hanya dipakai saat pengembangan dan migrasi database di GitHub Actions. | Aman untuk produksi; pembaruan otomatis dipantau Dependabot. |
| `nitro` (`3.0.261103-rc`) | Catatan stabilitas | Masih versi kandidat rilis (*Release Candidate*) bawaan TanStack Start | Tidak ada kerentanan keamanan tercatat, namun perlu diperbarui ke versi stabil begitu rilis resmi tersedia. | Pantau pembaruan bulanan via PR Dependabot. |

**Keputusan peninjauan:** Tidak perlu mengganti *tech-stack* saat ini; seluruh risiko yang ada tidak terpapar pada alur produksi dan sudah dijaga oleh tes otomatis serta Dependabot mingguan.

---

## 2. Daftar Pemeriksaan QA Staging Sebelum Data Siswa Masuk (3.2)

Jalankan seluruh poin di bawah ini pada alamat *staging* Vercel sebelum sekolah mulai menginput data siswa nyata.

### A. Kesiapan Deployment & Database
- [ ] Repositori GitHub sudah diubah ke status **Private**.
- [ ] Perlindungan cabang `main` (*Branch Protection*) aktif: wajib lewat Pull Request, tidak bisa *force-push*, dan wajib lulus pemeriksaan `CI Keamanan & Kualitas Kode`.
- [ ] Di GitHub → *Settings → Code security*: **Secret scanning**, **Push protection**, **Dependabot alerts**, dan **CodeQL** aktif.
- [ ] Variabel lingkungan di Vercel lengkap: `DATABASE_URL`, `BETTER_AUTH_SECRET` (acak minimal 32 karakter), `BETTER_AUTH_URL` (domain resmi HTTPS), dan variabel penyimpanan file jika dipakai.
- [ ] Workflow **Migrasi Database (Drizzle)** sudah dijalankan dan berhasil membuat seluruh tabel termasuk `percobaan_masuk` dan `log_audit`.
- [ ] Workflow **Seed Admin Awal** sudah dijalankan, lalu Admin berhasil login dan langsung diarahkan untuk mengganti kata sandi awal.

### B. Verifikasi Keamanan Lapisan Web & Sesi
- [ ] Membuka `GET /api/kesehatan` tanpa login hanya mengembalikan `{"ok":true}` tanpa detail rahasia atau pesan error mentah.
- [ ] Membuka `GET /api/kesehatan/diagnostik` tanpa login mengembalikan `401`, dengan akun Guru/Siswa mengembalikan `403`, dan hanya berhasil (`200`) dengan akun Admin yang sudah mengganti kata sandi.
- [ ] Mencoba login salah 5 kali berturut-turut dengan akun/IP yang sama menghasilkan penolakan `429` dengan pesan jeda waktu, lalu bisa login kembali setelah jeda atau dengan kata sandi benar.
- [ ] Di *Developer Tools → Application → Cookies*: cookie sesi memiliki tanda `HttpOnly`, `Secure`, dan `SameSite=Lax`.
- [ ] Di *Developer Tools → Network → Response Headers*: terlihat `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Strict-Transport-Security`, `Referrer-Policy`, dan `Content-Security-Policy-Report-Only`.
- [ ] Membuka seluruh halaman utama (Dasbor, Jurnal, Presensi, Nilai, Tugas Online, Bank Materi, Perangkat Ajar, Pengaturan, Log Audit) dan memeriksa tab *Console* browser: **tidak ada** peringatan pelanggaran CSP. *(Setelah bersih selama masa uji staging, CSP dapat dinaikkan dari mode Report-Only menjadi mode tegak/enforcing).*

### C. Verifikasi Hak Akses & Log Audit
- [ ] Selesaikan uji manual 6 akun lintas peran sesuai dokumen `docs/checklist-verifikasi-hak-akses-api.md` (terutama isolasi Siswa pada Tugas Online, kunci jawaban tidak muncul sebelum hasil terbit, dan catatan konseling tidak dapat diakses Admin maupun Siswa).
- [ ] Lakukan 1 aksi sensitif (misalnya reset kata sandi pengguna, ubah nilai, dan ekspor laporan), lalu buka **Pengaturan → Log Audit Keamanan** memakai akun Admin dan Kepala Sekolah: pastikan seluruh aktivitas tercatat lengkap tanpa menampilkan kata sandi atau isi catatan konseling.

---

## 3. Persetujuan Pra-Rilis (*Staging QA Sign-Off*)

| Tanggal | Pemeriksa | Alamat Staging | Hasil Uji | Keputusan |
| --- | --- | --- | --- | --- |
| _YYYY-MM-DD_ | _Nama Pemeriksa_ | _https://..._ | _Semua kotak di atas tercentang_ | _Siap Pakai Sekolah / Perlu Perbaikan_ |
