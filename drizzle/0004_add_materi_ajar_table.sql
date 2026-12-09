CREATE TYPE "public"."sumber_materi_ajar" AS ENUM('tautan', 'file');--> statement-breakpoint
CREATE TYPE "public"."jenis_materi_ajar" AS ENUM('presentasi', 'modul_pdf', 'tautan_video', 'lkpd');--> statement-breakpoint
CREATE TABLE "materi_ajar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guru_id" text NOT NULL,
	"mata_pelajaran_id" uuid NOT NULL,
	"judul" varchar(200) NOT NULL,
	"jenis" "jenis_materi_ajar" NOT NULL,
	"sumber" "sumber_materi_ajar" NOT NULL,
	"tautan_url" text,
	"penyedia_penyimpanan" varchar(30),
	"lokasi_file" text,
	"nama_file" varchar(255),
	"tipe_file" varchar(150),
	"ukuran_file" integer,
	"keterangan" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "materi_ajar" ADD CONSTRAINT "materi_ajar_guru_id_users_id_fk" FOREIGN KEY ("guru_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materi_ajar" ADD CONSTRAINT "materi_ajar_mata_pelajaran_id_mata_pelajaran_id_fk" FOREIGN KEY ("mata_pelajaran_id") REFERENCES "public"."mata_pelajaran"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "materi_ajar_guru_idx" ON "materi_ajar" USING btree ("guru_id");--> statement-breakpoint
CREATE INDEX "materi_ajar_mapel_idx" ON "materi_ajar" USING btree ("mata_pelajaran_id");--> statement-breakpoint
CREATE INDEX "materi_ajar_jenis_idx" ON "materi_ajar" USING btree ("jenis");--> statement-breakpoint
CREATE INDEX "materi_ajar_dibuat_pada_idx" ON "materi_ajar" USING btree ("dibuat_pada");