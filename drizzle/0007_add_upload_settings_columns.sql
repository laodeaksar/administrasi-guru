ALTER TABLE "pengaturan_sekolah"
  ADD COLUMN IF NOT EXISTS "unggah_file_aktif" boolean,
  ADD COLUMN IF NOT EXISTS "penyedia_unggah" varchar(20),
  ADD COLUMN IF NOT EXISTS "batas_ukuran_unggah_mb" smallint,
  ADD COLUMN IF NOT EXISTS "format_unggah_diizinkan" jsonb;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pengaturan_sekolah_penyedia_unggah_check'
  ) THEN
    ALTER TABLE "pengaturan_sekolah"
      ADD CONSTRAINT "pengaturan_sekolah_penyedia_unggah_check"
      CHECK ("penyedia_unggah" IS NULL OR "penyedia_unggah" IN ('auto', 'supabase', 'r2'));
  END IF;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pengaturan_sekolah_batas_ukuran_unggah_check'
  ) THEN
    ALTER TABLE "pengaturan_sekolah"
      ADD CONSTRAINT "pengaturan_sekolah_batas_ukuran_unggah_check"
      CHECK ("batas_ukuran_unggah_mb" IS NULL OR ("batas_ukuran_unggah_mb" >= 1 AND "batas_ukuran_unggah_mb" <= 4));
  END IF;
END $$;
