CREATE TYPE "public"."kategori_catatan_sikap" AS ENUM('positif', 'pelanggaran', 'konseling');--> statement-breakpoint
CREATE TABLE "catatan_sikap" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"siswa_id" uuid NOT NULL,
	"guru_id" text NOT NULL,
	"tahun_ajaran_id" uuid NOT NULL,
	"tanggal" date NOT NULL,
	"kategori" "kategori_catatan_sikap" NOT NULL,
	"deskripsi" text NOT NULL,
	"dibuat_pada" timestamp with time zone DEFAULT now() NOT NULL,
	"diperbarui_pada" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catatan_sikap" ADD CONSTRAINT "catatan_sikap_siswa_id_siswa_id_fk" FOREIGN KEY ("siswa_id") REFERENCES "public"."siswa"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catatan_sikap" ADD CONSTRAINT "catatan_sikap_guru_id_users_id_fk" FOREIGN KEY ("guru_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catatan_sikap" ADD CONSTRAINT "catatan_sikap_tahun_ajaran_id_tahun_ajaran_id_fk" FOREIGN KEY ("tahun_ajaran_id") REFERENCES "public"."tahun_ajaran"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "catatan_sikap_tahun_tanggal_idx" ON "catatan_sikap" USING btree ("tahun_ajaran_id","tanggal");--> statement-breakpoint
CREATE INDEX "catatan_sikap_siswa_idx" ON "catatan_sikap" USING btree ("siswa_id");--> statement-breakpoint
CREATE INDEX "catatan_sikap_guru_idx" ON "catatan_sikap" USING btree ("guru_id");--> statement-breakpoint
CREATE INDEX "catatan_sikap_kategori_idx" ON "catatan_sikap" USING btree ("kategori");