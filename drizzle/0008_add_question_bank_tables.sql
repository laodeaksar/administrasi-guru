CREATE TYPE "public"."jenis_butir_soal" AS ENUM('pilihan_ganda', 'uraian');--> statement-breakpoint
CREATE TYPE "public"."tingkat_kesulitan_soal" AS ENUM('mudah', 'sedang', 'sulit');--> statement-breakpoint
CREATE TABLE "butir_soal" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pengampu_mapel_id" uuid NOT NULL,
	"perangkat_ajar_id" uuid,
	"kode_tp" varchar(40),
	"tujuan_pembelajaran" text NOT NULL,
	"jenis" "jenis_butir_soal" NOT NULL,
	"tingkat_kesulitan" "tingkat_kesulitan_soal" NOT NULL,
	"isi_soal" text NOT NULL,
	"pilihan_jawaban" jsonb,
	"kunci_jawaban" text NOT NULL,
	"pedoman_penskoran" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kisi_kisi" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pengampu_mapel_id" uuid NOT NULL,
	"judul" varchar(200) NOT NULL,
	"nama_asesmen" varchar(120),
	"catatan" text,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "butir_kisi_kisi" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kisi_kisi_id" uuid NOT NULL,
	"butir_soal_id" uuid NOT NULL,
	"nomor_soal" integer NOT NULL,
	"indikator_soal" text,
	"bobot_skor" integer DEFAULT 1 NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "butir_kisi_kisi_nomor_positif_check" CHECK ("butir_kisi_kisi"."nomor_soal" >= 1),
	CONSTRAINT "butir_kisi_kisi_bobot_positif_check" CHECK ("butir_kisi_kisi"."bobot_skor" >= 1)
);
--> statement-breakpoint
ALTER TABLE "butir_soal" ADD CONSTRAINT "butir_soal_pengampu_mapel_id_pengampu_mapel_id_fk" FOREIGN KEY ("pengampu_mapel_id") REFERENCES "public"."pengampu_mapel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "butir_soal" ADD CONSTRAINT "butir_soal_perangkat_ajar_id_perangkat_ajar_id_fk" FOREIGN KEY ("perangkat_ajar_id") REFERENCES "public"."perangkat_ajar"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kisi_kisi" ADD CONSTRAINT "kisi_kisi_pengampu_mapel_id_pengampu_mapel_id_fk" FOREIGN KEY ("pengampu_mapel_id") REFERENCES "public"."pengampu_mapel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "butir_kisi_kisi" ADD CONSTRAINT "butir_kisi_kisi_kisi_kisi_id_kisi_kisi_id_fk" FOREIGN KEY ("kisi_kisi_id") REFERENCES "public"."kisi_kisi"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "butir_kisi_kisi" ADD CONSTRAINT "butir_kisi_kisi_butir_soal_id_butir_soal_id_fk" FOREIGN KEY ("butir_soal_id") REFERENCES "public"."butir_soal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "butir_soal_pengampu_idx" ON "butir_soal" USING btree ("pengampu_mapel_id");--> statement-breakpoint
CREATE INDEX "butir_soal_perangkat_idx" ON "butir_soal" USING btree ("perangkat_ajar_id");--> statement-breakpoint
CREATE INDEX "butir_soal_jenis_idx" ON "butir_soal" USING btree ("jenis");--> statement-breakpoint
CREATE INDEX "butir_soal_tingkat_idx" ON "butir_soal" USING btree ("tingkat_kesulitan");--> statement-breakpoint
CREATE INDEX "butir_soal_diperbarui_idx" ON "butir_soal" USING btree ("diperbarui_pada");--> statement-breakpoint
CREATE INDEX "kisi_kisi_pengampu_idx" ON "kisi_kisi" USING btree ("pengampu_mapel_id");--> statement-breakpoint
CREATE INDEX "kisi_kisi_diperbarui_idx" ON "kisi_kisi" USING btree ("diperbarui_pada");--> statement-breakpoint
CREATE UNIQUE INDEX "butir_kisi_kisi_unik_idx" ON "butir_kisi_kisi" USING btree ("kisi_kisi_id","butir_soal_id");--> statement-breakpoint
CREATE INDEX "butir_kisi_kisi_kisi_nomor_idx" ON "butir_kisi_kisi" USING btree ("kisi_kisi_id","nomor_soal");--> statement-breakpoint
CREATE INDEX "butir_kisi_kisi_soal_idx" ON "butir_kisi_kisi" USING btree ("butir_soal_id");
