CREATE TYPE "public"."jenis_perangkat_ajar" AS ENUM('cp_atp', 'modul_ajar', 'prota', 'prosem', 'lkpd');--> statement-breakpoint
CREATE TYPE "public"."status_perangkat_ajar" AS ENUM('draft', 'menunggu_review', 'disetujui');--> statement-breakpoint
CREATE TABLE "perangkat_ajar" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pengampu_mapel_id" uuid NOT NULL,
	"jenis" "jenis_perangkat_ajar" NOT NULL,
	"judul" varchar(200) NOT NULL,
	"isi" jsonb NOT NULL,
	"status" "status_perangkat_ajar" DEFAULT 'draft' NOT NULL,
	"catatan_review" text,
	"direview_oleh_id" text,
	"direview_pada" timestamp with time zone,
	"diajukan_pada" timestamp with time zone,
	"penyedia_penyimpanan" varchar(30),
	"lokasi_file" text,
	"nama_file" varchar(255),
	"tipe_file" varchar(150),
	"ukuran_file" integer,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "perangkat_ajar" ADD CONSTRAINT "perangkat_ajar_pengampu_mapel_id_pengampu_mapel_id_fk" FOREIGN KEY ("pengampu_mapel_id") REFERENCES "public"."pengampu_mapel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "perangkat_ajar" ADD CONSTRAINT "perangkat_ajar_direview_oleh_id_users_id_fk" FOREIGN KEY ("direview_oleh_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "perangkat_ajar_pengampu_idx" ON "perangkat_ajar" USING btree ("pengampu_mapel_id");--> statement-breakpoint
CREATE INDEX "perangkat_ajar_jenis_idx" ON "perangkat_ajar" USING btree ("jenis");--> statement-breakpoint
CREATE INDEX "perangkat_ajar_status_idx" ON "perangkat_ajar" USING btree ("status");--> statement-breakpoint
CREATE INDEX "perangkat_ajar_pengampu_jenis_status_idx" ON "perangkat_ajar" USING btree ("pengampu_mapel_id","jenis","status");--> statement-breakpoint
CREATE INDEX "perangkat_ajar_diperbarui_pada_idx" ON "perangkat_ajar" USING btree ("diperbarui_pada");--> statement-breakpoint
ALTER TABLE "jurnal_mengajar" ADD CONSTRAINT "jurnal_mengajar_perangkat_ajar_id_perangkat_ajar_id_fk" FOREIGN KEY ("perangkat_ajar_id") REFERENCES "public"."perangkat_ajar"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "jurnal_mengajar_perangkat_ajar_idx" ON "jurnal_mengajar" USING btree ("perangkat_ajar_id");
