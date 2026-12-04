CREATE TYPE "public"."peran_pengguna" AS ENUM('admin', 'kepala_sekolah', 'guru', 'siswa');--> statement-breakpoint
CREATE TYPE "public"."jenis_kelamin" AS ENUM('L', 'P');--> statement-breakpoint
CREATE TYPE "public"."aturan_remedial" AS ENUM('ganti_nilai_awal', 'batas_maksimal');--> statement-breakpoint
CREATE TYPE "public"."semester_ajaran" AS ENUM('ganjil', 'genap');--> statement-breakpoint
CREATE TYPE "public"."jenis_penilaian" AS ENUM('formatif', 'sumatif');--> statement-breakpoint
CREATE TYPE "public"."status_presensi" AS ENUM('hadir', 'sakit', 'izin', 'alpa');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"kedaluwarsa_pada" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"alamat_ip" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"email" text NOT NULL,
	"email_terverifikasi" boolean DEFAULT false NOT NULL,
	"foto" text,
	"nip" varchar(30),
	"nisn" varchar(20),
	"peran" "peran_pengguna" DEFAULT 'guru' NOT NULL,
	"wajib_ganti_kata_sandi" boolean DEFAULT true NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_nisn_unique" UNIQUE("nisn")
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"kedaluwarsa_pada" timestamp with time zone NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tahun_ajaran" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nama" varchar(50) NOT NULL,
	"semester" "semester_ajaran" NOT NULL,
	"tanggal_mulai" date,
	"tanggal_selesai" date,
	"aktif" boolean DEFAULT false NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "anggota_kelas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"siswa_id" uuid NOT NULL,
	"kelas_id" uuid NOT NULL,
	"tahun_ajaran_id" uuid NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kelas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nama" varchar(50) NOT NULL,
	"tingkat" varchar(20) NOT NULL,
	"tahun_ajaran_id" uuid NOT NULL,
	"wali_kelas_id" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pengaturan_sekolah" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"nama_sekolah" varchar(200),
	"jenjang" varchar(50),
	"nilai_min" numeric(6, 2),
	"nilai_max" numeric(6, 2),
	"batas_ketuntasan" numeric(6, 2),
	"aturan_remedial" "aturan_remedial",
	"nilai_maksimal_remedial" numeric(6, 2),
	"sakit_dihitung_hadir" boolean,
	"izin_dihitung_hadir" boolean,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pengaturan_sekolah_satu_baris_check" CHECK ("pengaturan_sekolah"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "siswa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nisn" varchar(20) NOT NULL,
	"nama" varchar(150) NOT NULL,
	"jenis_kelamin" "jenis_kelamin" NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL,
	"user_id" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "siswa_nisn_unique" UNIQUE("nisn"),
	CONSTRAINT "siswa_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "pengampu_mapel" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guru_id" text NOT NULL,
	"kelas_id" uuid NOT NULL,
	"mata_pelajaran_id" uuid NOT NULL,
	"tahun_ajaran_id" uuid NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mata_pelajaran" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kode" varchar(30) NOT NULL,
	"nama" varchar(120) NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mata_pelajaran_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "kategori_penilaian" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pengampu_mapel_id" uuid NOT NULL,
	"nama" varchar(100) NOT NULL,
	"jenis" "jenis_penilaian" NOT NULL,
	"bobot" numeric(5, 2) NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "asesmen" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kategori_penilaian_id" uuid NOT NULL,
	"judul" varchar(150) NOT NULL,
	"tanggal" date NOT NULL,
	"batas_ketercapaian" numeric(5, 2),
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "presensi_siswa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"jurnal_mengajar_id" uuid NOT NULL,
	"siswa_id" uuid NOT NULL,
	"status" "status_presensi" NOT NULL,
	"keterangan" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "nilai_siswa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"asesmen_id" uuid NOT NULL,
	"siswa_id" uuid NOT NULL,
	"nilai_awal" numeric(6, 2) NOT NULL,
	"nilai_remedial" numeric(6, 2),
	"nilai_akhir" numeric(6, 2) NOT NULL,
	"catatan" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jurnal_mengajar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pengampu_mapel_id" uuid NOT NULL,
	"tanggal" date NOT NULL,
	"pertemuan_ke" integer NOT NULL,
	"materi" text NOT NULL,
	"catatan_kejadian" text,
	"refleksi" text,
	"perangkat_ajar_id" uuid,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jadwal_mengajar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pengampu_mapel_id" uuid NOT NULL,
	"hari" smallint NOT NULL,
	"jam_mulai" time NOT NULL,
	"jam_selesai" time NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "jadwal_mengajar_hari_valid_check" CHECK ("jadwal_mengajar"."hari" >= 1 AND "jadwal_mengajar"."hari" <= 7)
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anggota_kelas" ADD CONSTRAINT "anggota_kelas_siswa_id_siswa_id_fk" FOREIGN KEY ("siswa_id") REFERENCES "public"."siswa"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anggota_kelas" ADD CONSTRAINT "anggota_kelas_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anggota_kelas" ADD CONSTRAINT "anggota_kelas_tahun_ajaran_id_tahun_ajaran_id_fk" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "public"."tahun_ajaran"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_tahun_ajaran_id_tahun_ajaran_id_fk" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "public"."tahun_ajaran"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelas" ADD CONSTRAINT "kelas_wali_kelas_id_users_id_fk" FOREIGN KEY ("wali_kelas_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "siswa" ADD CONSTRAINT "siswa_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengampu_mapel" ADD CONSTRAINT "pengampu_mapel_guru_id_users_id_fk" FOREIGN KEY ("guru_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengampu_mapel" ADD CONSTRAINT "pengampu_mapel_kelas_id_kelas_id_fk" FOREIGN KEY ("kelas_id") REFERENCES "public"."kelas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengampu_mapel" ADD CONSTRAINT "pengampu_mapel_mata_pelajaran_id_mata_pelajaran_id_fk" FOREIGN KEY ("mata_pelajaran_id") REFERENCES "public"."mata_pelajaran"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengampu_mapel" ADD CONSTRAINT "pengampu_mapel_tahun_ajaran_id_tahun_ajaran_id_fk" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "public"."tahun_ajaran"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kategori_penilaian" ADD CONSTRAINT "kategori_penilaian_pengampu_mapel_id_pengampu_mapel_id_fk" FOREIGN KEY ("pengampu_mapel_id") REFERENCES "public"."pengampu_mapel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asesmen" ADD CONSTRAINT "asesmen_kategori_penilaian_id_kategori_penilaian_id_fk" FOREIGN KEY ("kategori_penilaian_id") REFERENCES "public"."kategori_penilaian"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presensi_siswa" ADD CONSTRAINT "presensi_siswa_jurnal_mengajar_id_jurnal_mengajar_id_fk" FOREIGN KEY ("jurnal_mengajar_id") REFERENCES "public"."jurnal_mengajar"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presensi_siswa" ADD CONSTRAINT "presensi_siswa_siswa_id_siswa_id_fk" FOREIGN KEY ("siswa_id") REFERENCES "public"."siswa"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nilai_siswa" ADD CONSTRAINT "nilai_siswa_asesmen_id_asesmen_id_fk" FOREIGN KEY ("asesmen_id") REFERENCES "public"."asesmen"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nilai_siswa" ADD CONSTRAINT "nilai_siswa_siswa_id_siswa_id_fk" FOREIGN KEY ("siswa_id") REFERENCES "public"."siswa"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jurnal_mengajar" ADD CONSTRAINT "jurnal_mengajar_pengampu_mapel_id_pengampu_mapel_id_fk" FOREIGN KEY ("pengampu_mapel_id") REFERENCES "public"."pengampu_mapel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jadwal_mengajar" ADD CONSTRAINT "jadwal_mengajar_pengampu_mapel_id_pengampu_mapel_id_fk" FOREIGN KEY ("pengampu_mapel_id") REFERENCES "public"."pengampu_mapel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_user_id_idx" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "users_peran_idx" ON "users" USING btree ("peran");--> statement-breakpoint
CREATE INDEX "verifications_identifier_idx" ON "verifications" USING btree ("identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "tahun_ajaran_nama_semester_unik_idx" ON "tahun_ajaran" USING btree ("nama","semester");--> statement-breakpoint
CREATE UNIQUE INDEX "tahun_ajaran_hanya_satu_aktif_idx" ON "tahun_ajaran" USING btree ("aktif") WHERE "tahun_ajaran"."aktif" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "anggota_kelas_siswa_tahun_unik_idx" ON "anggota_kelas" USING btree ("siswa_id","tahun_ajaran_id");--> statement-breakpoint
CREATE INDEX "anggota_kelas_kelas_idx" ON "anggota_kelas" USING btree ("kelas_id");--> statement-breakpoint
CREATE UNIQUE INDEX "kelas_nama_tahun_ajaran_unik_idx" ON "kelas" USING btree ("nama","tahun_ajaran_id");--> statement-breakpoint
CREATE INDEX "kelas_wali_kelas_idx" ON "kelas" USING btree ("wali_kelas_id");--> statement-breakpoint
CREATE INDEX "siswa_nama_idx" ON "siswa" USING btree ("nama");--> statement-breakpoint
CREATE UNIQUE INDEX "pengampu_mapel_kelas_mapel_tahun_unik_idx" ON "pengampu_mapel" USING btree ("kelas_id","mata_pelajaran_id","tahun_ajaran_id");--> statement-breakpoint
CREATE INDEX "pengampu_mapel_guru_idx" ON "pengampu_mapel" USING btree ("guru_id");--> statement-breakpoint
CREATE INDEX "kategori_penilaian_pengampu_idx" ON "kategori_penilaian" USING btree ("pengampu_mapel_id");--> statement-breakpoint
CREATE INDEX "asesmen_kategori_idx" ON "asesmen" USING btree ("kategori_penilaian_id");--> statement-breakpoint
CREATE UNIQUE INDEX "presensi_siswa_jurnal_siswa_unik_idx" ON "presensi_siswa" USING btree ("jurnal_mengajar_id","siswa_id");--> statement-breakpoint
CREATE INDEX "presensi_siswa_siswa_idx" ON "presensi_siswa" USING btree ("siswa_id");--> statement-breakpoint
CREATE UNIQUE INDEX "nilai_siswa_asesmen_siswa_unik_idx" ON "nilai_siswa" USING btree ("asesmen_id","siswa_id");--> statement-breakpoint
CREATE INDEX "nilai_siswa_siswa_idx" ON "nilai_siswa" USING btree ("siswa_id");--> statement-breakpoint
CREATE INDEX "jurnal_mengajar_pengampu_tanggal_idx" ON "jurnal_mengajar" USING btree ("pengampu_mapel_id","tanggal");--> statement-breakpoint
CREATE INDEX "jadwal_mengajar_pengampu_idx" ON "jadwal_mengajar" USING btree ("pengampu_mapel_id");