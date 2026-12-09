CREATE TYPE "public"."jenis_kalender_akademik" AS ENUM('libur_nasional', 'libur_sekolah', 'kegiatan_non_belajar');--> statement-breakpoint
CREATE TABLE "kalender_akademik" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tahun_ajaran_id" uuid NOT NULL,
	"tanggal_mulai" date NOT NULL,
	"tanggal_selesai" date NOT NULL,
	"jenis" "jenis_kalender_akademik" NOT NULL,
	"keterangan" text NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kalender_akademik_rentang_tanggal_check" CHECK ("kalender_akademik"."tanggal_selesai" >= "kalender_akademik"."tanggal_mulai")
);
--> statement-breakpoint
ALTER TABLE "kalender_akademik" ADD CONSTRAINT "kalender_akademik_tahun_ajaran_id_tahun_ajaran_id_fk" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "public"."tahun_ajaran"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kalender_akademik_tahun_tanggal_idx" ON "kalender_akademik" USING btree ("tahun_ajaran_id","tanggal_mulai","tanggal_selesai");--> statement-breakpoint
CREATE INDEX "kalender_akademik_jenis_idx" ON "kalender_akademik" USING btree ("jenis");