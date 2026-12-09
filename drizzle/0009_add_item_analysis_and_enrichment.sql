-- Migrasi Tahap 3 (Tahap D): Analisis Butir Soal, Remedial, dan Pengayaan
-- Menambah kolom opsional batas_pengayaan di pengaturan_sekolah (tanpa nilai bawaan)
-- serta dua tabel baru: butir_analisis_asesmen dan hasil_butir_siswa.

ALTER TABLE "pengaturan_sekolah"
  ADD COLUMN IF NOT EXISTS "batas_pengayaan" numeric(6, 2);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "butir_analisis_asesmen" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "asesmen_id" uuid NOT NULL,
  "butir_soal_id" uuid,
  "nomor_soal" integer NOT NULL,
  "label_butir" varchar(255),
  "skor_maksimal" numeric(6, 2) DEFAULT '1.00' NOT NULL,
  "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
  "diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "butir_analisis_asesmen_nomor_positif_check" CHECK ("butir_analisis_asesmen"."nomor_soal" >= 1),
  CONSTRAINT "butir_analisis_asesmen_skor_maks_positif_check" CHECK ("butir_analisis_asesmen"."skor_maksimal" > 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hasil_butir_siswa" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "butir_analisis_id" uuid NOT NULL,
  "siswa_id" uuid NOT NULL,
  "skor_diperoleh" numeric(6, 2) NOT NULL,
  "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
  "diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "hasil_butir_siswa_skor_non_negatif_check" CHECK ("hasil_butir_siswa"."skor_diperoleh" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "butir_analisis_asesmen"
    ADD CONSTRAINT "butir_analisis_asesmen_asesmen_id_asesmen_id_fk"
    FOREIGN KEY ("asesmen_id") REFERENCES "public"."asesmen"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "butir_analisis_asesmen"
    ADD CONSTRAINT "butir_analisis_asesmen_butir_soal_id_butir_soal_id_fk"
    FOREIGN KEY ("butir_soal_id") REFERENCES "public"."butir_soal"("id")
    ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "hasil_butir_siswa"
    ADD CONSTRAINT "hasil_butir_siswa_butir_analisis_id_butir_analisis_asesmen_id_fk"
    FOREIGN KEY ("butir_analisis_id") REFERENCES "public"."butir_analisis_asesmen"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "hasil_butir_siswa"
    ADD CONSTRAINT "hasil_butir_siswa_siswa_id_siswa_id_fk"
    FOREIGN KEY ("siswa_id") REFERENCES "public"."siswa"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "butir_analisis_asesmen_nomor_unik_idx"
  ON "butir_analisis_asesmen" USING btree ("asesmen_id","nomor_soal");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "butir_analisis_asesmen_asesmen_idx"
  ON "butir_analisis_asesmen" USING btree ("asesmen_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "butir_analisis_asesmen_soal_idx"
  ON "butir_analisis_asesmen" USING btree ("butir_soal_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "hasil_butir_siswa_butir_siswa_unik_idx"
  ON "hasil_butir_siswa" USING btree ("butir_analisis_id","siswa_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hasil_butir_siswa_butir_idx"
  ON "hasil_butir_siswa" USING btree ("butir_analisis_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hasil_butir_siswa_siswa_idx"
  ON "hasil_butir_siswa" USING btree ("siswa_id");
