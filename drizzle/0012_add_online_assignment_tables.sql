DO $$ BEGIN
  CREATE TYPE "public"."status_tugas" AS ENUM('draft', 'terbit');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
  CREATE TYPE "public"."status_pengerjaan_tugas" AS ENUM('belum_mulai', 'sedang_dikerjakan', 'dikumpulkan', 'sudah_dinilai');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tugas" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "pengampu_mapel_id" uuid NOT NULL,
  "asesmen_id" uuid,
  "judul" varchar(200) NOT NULL,
  "petunjuk" text,
  "status" "status_tugas" DEFAULT 'draft' NOT NULL,
  "waktu_buka" timestamp with time zone,
  "waktu_tutup" timestamp with time zone,
  "diterbitkan_pada" timestamp with time zone,
  "hasil_diterbitkan_pada" timestamp with time zone,
  "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
  "diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tugas"
    ADD CONSTRAINT "tugas_pengampu_mapel_id_pengampu_mapel_id_fk"
    FOREIGN KEY ("pengampu_mapel_id") REFERENCES "public"."pengampu_mapel"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tugas"
    ADD CONSTRAINT "tugas_asesmen_id_asesmen_id_fk"
    FOREIGN KEY ("asesmen_id") REFERENCES "public"."asesmen"("id")
    ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tugas_pengampu_idx" ON "tugas" USING btree ("pengampu_mapel_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tugas_status_idx" ON "tugas" USING btree ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tugas_asesmen_idx" ON "tugas" USING btree ("asesmen_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tugas_diperbarui_idx" ON "tugas" USING btree ("diperbarui_pada");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "soal_tugas" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tugas_id" uuid NOT NULL,
  "butir_soal_id" uuid,
  "urutan" integer NOT NULL,
  "jenis" "jenis_butir_soal" NOT NULL,
  "isi_soal" text NOT NULL,
  "pilihan_jawaban" jsonb,
  "kunci_jawaban" text NOT NULL,
  "pedoman_penskoran" text,
  "skor_maksimal" numeric(6, 2) DEFAULT '10.00' NOT NULL,
  "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
  "diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "soal_tugas_urutan_positif_check" CHECK ("urutan" >= 1),
  CONSTRAINT "soal_tugas_skor_maks_positif_check" CHECK ("skor_maksimal" > 0)
);--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "soal_tugas"
    ADD CONSTRAINT "soal_tugas_tugas_id_tugas_id_fk"
    FOREIGN KEY ("tugas_id") REFERENCES "public"."tugas"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "soal_tugas"
    ADD CONSTRAINT "soal_tugas_butir_soal_id_butir_soal_id_fk"
    FOREIGN KEY ("butir_soal_id") REFERENCES "public"."butir_soal"("id")
    ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "soal_tugas_tugas_urutan_unik_idx" ON "soal_tugas" USING btree ("tugas_id", "urutan");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "soal_tugas_tugas_idx" ON "soal_tugas" USING btree ("tugas_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "soal_tugas_butir_soal_idx" ON "soal_tugas" USING btree ("butir_soal_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pengerjaan_tugas" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tugas_id" uuid NOT NULL,
  "siswa_id" uuid NOT NULL,
  "status" "status_pengerjaan_tugas" DEFAULT 'belum_mulai' NOT NULL,
  "waktu_mulai" timestamp with time zone,
  "waktu_kumpul" timestamp with time zone,
  "nilai_total" numeric(6, 2),
  "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
  "diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "pengerjaan_tugas_nilai_non_negatif_check" CHECK ("nilai_total" IS NULL OR "nilai_total" >= 0)
);--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "pengerjaan_tugas"
    ADD CONSTRAINT "pengerjaan_tugas_tugas_id_tugas_id_fk"
    FOREIGN KEY ("tugas_id") REFERENCES "public"."tugas"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "pengerjaan_tugas"
    ADD CONSTRAINT "pengerjaan_tugas_siswa_id_siswa_id_fk"
    FOREIGN KEY ("siswa_id") REFERENCES "public"."siswa"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "pengerjaan_tugas_tugas_siswa_unik_idx" ON "pengerjaan_tugas" USING btree ("tugas_id", "siswa_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pengerjaan_tugas_tugas_status_idx" ON "pengerjaan_tugas" USING btree ("tugas_id", "status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pengerjaan_tugas_siswa_idx" ON "pengerjaan_tugas" USING btree ("siswa_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "jawaban_siswa" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "pengerjaan_tugas_id" uuid NOT NULL,
  "soal_tugas_id" uuid NOT NULL,
  "isi_jawaban" text,
  "pilihan_dipilih" varchar(10),
  "skor" numeric(6, 2),
  "catatan_guru" text,
  "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
  "diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "jawaban_siswa_skor_non_negatif_check" CHECK ("skor" IS NULL OR "skor" >= 0)
);--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "jawaban_siswa"
    ADD CONSTRAINT "jawaban_siswa_pengerjaan_tugas_id_pengerjaan_tugas_id_fk"
    FOREIGN KEY ("pengerjaan_tugas_id") REFERENCES "public"."pengerjaan_tugas"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "jawaban_siswa"
    ADD CONSTRAINT "jawaban_siswa_soal_tugas_id_soal_tugas_id_fk"
    FOREIGN KEY ("soal_tugas_id") REFERENCES "public"."soal_tugas"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "jawaban_siswa_pengerjaan_soal_unik_idx" ON "jawaban_siswa" USING btree ("pengerjaan_tugas_id", "soal_tugas_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "jawaban_siswa_pengerjaan_idx" ON "jawaban_siswa" USING btree ("pengerjaan_tugas_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "jawaban_siswa_soal_idx" ON "jawaban_siswa" USING btree ("soal_tugas_id");
