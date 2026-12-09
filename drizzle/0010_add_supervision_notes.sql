DO $$ BEGIN
  CREATE TYPE "public"."aksi_supervisi" AS ENUM('disetujui', 'dikembalikan');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "catatan_supervisi" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "perangkat_ajar_id" uuid NOT NULL,
  "peninjau_id" text,
  "aksi" "aksi_supervisi" NOT NULL,
  "catatan" text,
  "dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "catatan_supervisi" ADD CONSTRAINT "catatan_supervisi_perangkat_ajar_id_perangkat_ajar_id_fk" FOREIGN KEY ("perangkat_ajar_id") REFERENCES "public"."perangkat_ajar"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "catatan_supervisi" ADD CONSTRAINT "catatan_supervisi_peninjau_id_users_id_fk" FOREIGN KEY ("peninjau_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "catatan_supervisi_perangkat_waktu_idx" ON "catatan_supervisi" USING btree ("perangkat_ajar_id","dibuat_pada");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "catatan_supervisi_peninjau_idx" ON "catatan_supervisi" USING btree ("peninjau_id");
