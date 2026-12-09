ALTER TABLE "pengaturan_sekolah"
  ADD COLUMN IF NOT EXISTS "hari_masuk_per_minggu" smallint NOT NULL DEFAULT 5;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'pengaturan_sekolah_hari_masuk_check'
  ) THEN
    ALTER TABLE "pengaturan_sekolah"
      ADD CONSTRAINT "pengaturan_sekolah_hari_masuk_check"
      CHECK ("hari_masuk_per_minggu" IN (5, 6));
  END IF;
END $$;
