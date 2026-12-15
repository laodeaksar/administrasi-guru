CREATE TABLE IF NOT EXISTS "log_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pelaku_id" text,
	"nama_pelaku" varchar(160) NOT NULL,
	"peran_pelaku" varchar(32) NOT NULL,
	"aksi" varchar(64) NOT NULL,
	"tipe_objek" varchar(64) NOT NULL,
	"objek_id" varchar(120),
	"ringkasan" text NOT NULL,
	"alamat_ip" varchar(64),
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "log_audit" ADD CONSTRAINT "log_audit_pelaku_id_users_id_fk" FOREIGN KEY ("pelaku_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "log_audit_dibuat_idx" ON "log_audit" USING btree ("dibuat_pada");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "log_audit_aksi_idx" ON "log_audit" USING btree ("aksi");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "log_audit_pelaku_idx" ON "log_audit" USING btree ("pelaku_id");
