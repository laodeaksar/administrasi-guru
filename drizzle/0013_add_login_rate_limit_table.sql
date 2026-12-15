CREATE TABLE IF NOT EXISTS "percobaan_masuk" (
	"kunci" text PRIMARY KEY NOT NULL,
	"cakupan" varchar(24) NOT NULL,
	"jumlah_gagal" integer DEFAULT 0 NOT NULL,
	"jendela_mulai_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diblokir_sampai" timestamp with time zone,
	"percobaan_terakhir_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "percobaan_masuk_terakhir_idx" ON "percobaan_masuk" USING btree ("percobaan_terakhir_pada");
