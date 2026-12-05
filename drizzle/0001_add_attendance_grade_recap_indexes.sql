CREATE INDEX "anggota_kelas_tahun_kelas_siswa_idx" ON "anggota_kelas" USING btree ("tahun_ajaran_id","kelas_id","siswa_id");--> statement-breakpoint
CREATE INDEX "kelas_tahun_wali_kelas_idx" ON "kelas" USING btree ("tahun_ajaran_id","wali_kelas_id");--> statement-breakpoint
CREATE INDEX "siswa_aktif_nama_idx" ON "siswa" USING btree ("aktif","nama");--> statement-breakpoint
CREATE INDEX "pengampu_mapel_tahun_guru_idx" ON "pengampu_mapel" USING btree ("tahun_ajaran_id","guru_id");--> statement-breakpoint
CREATE INDEX "pengampu_mapel_tahun_kelas_idx" ON "pengampu_mapel" USING btree ("tahun_ajaran_id","kelas_id");--> statement-breakpoint
CREATE INDEX "kategori_penilaian_pengampu_jenis_nama_idx" ON "kategori_penilaian" USING btree ("pengampu_mapel_id","jenis","nama");--> statement-breakpoint
CREATE INDEX "asesmen_kategori_tanggal_idx" ON "asesmen" USING btree ("kategori_penilaian_id","tanggal");--> statement-breakpoint
CREATE INDEX "asesmen_tanggal_idx" ON "asesmen" USING btree ("tanggal");--> statement-breakpoint
CREATE INDEX "presensi_siswa_jurnal_status_idx" ON "presensi_siswa" USING btree ("jurnal_mengajar_id","status");--> statement-breakpoint
CREATE INDEX "presensi_siswa_siswa_status_idx" ON "presensi_siswa" USING btree ("siswa_id","status");--> statement-breakpoint
CREATE INDEX "nilai_siswa_siswa_asesmen_idx" ON "nilai_siswa" USING btree ("siswa_id","asesmen_id");--> statement-breakpoint
CREATE INDEX "nilai_siswa_asesmen_nilai_akhir_idx" ON "nilai_siswa" USING btree ("asesmen_id","nilai_akhir");--> statement-breakpoint
CREATE INDEX "jurnal_mengajar_tanggal_idx" ON "jurnal_mengajar" USING btree ("tanggal");