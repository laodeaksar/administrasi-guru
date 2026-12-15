// Daftar kode dan label aksi sensitif yang dicatat pada Log Audit

export const AUDIT_ACTIONS = {
  USER_CREATED: 'pengguna_dibuat',
  USER_PASSWORD_RESET: 'kata_sandi_direset',
  ASSESSMENT_CREATED: 'asesmen_dibuat',
  ASSESSMENT_UPDATED: 'asesmen_diubah',
  ASSESSMENT_DELETED: 'asesmen_dihapus',
  GRADE_SAVED: 'nilai_disimpan',
  ATTITUDE_NOTE_CREATED: 'catatan_sikap_dibuat',
  ATTITUDE_NOTE_UPDATED: 'catatan_sikap_diubah',
  ATTITUDE_NOTE_DELETED: 'catatan_sikap_dihapus',
  TEACHING_DOC_REVIEWED: 'perangkat_ajar_ditinjau',
  ASSIGNMENT_RESULTS_PUBLISHED: 'hasil_tugas_diterbitkan',
  ASSIGNMENT_RESULTS_UNPUBLISHED: 'hasil_tugas_ditarik',
  ASSIGNMENT_SCORES_SYNCED: 'nilai_tugas_disinkronkan',
  DATA_EXPORTED: 'data_diekspor',
} as const

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS]

export const AUDIT_ACTION_VALUES = Object.values(AUDIT_ACTIONS) as [AuditAction, ...AuditAction[]]

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  pengguna_dibuat: 'Buat Akun & Kata Sandi',
  kata_sandi_direset: 'Reset Kata Sandi',
  asesmen_dibuat: 'Buat Asesmen Nilai',
  asesmen_diubah: 'Ubah Asesmen Nilai',
  asesmen_dihapus: 'Hapus Asesmen Nilai',
  nilai_disimpan: 'Simpan Nilai Siswa',
  catatan_sikap_dibuat: 'Buat Catatan Sikap/Konseling',
  catatan_sikap_diubah: 'Ubah Catatan Sikap/Konseling',
  catatan_sikap_dihapus: 'Hapus Catatan Sikap/Konseling',
  perangkat_ajar_ditinjau: 'Persetujuan/Review Perangkat Ajar',
  hasil_tugas_diterbitkan: 'Terbitkan Hasil Tugas Online',
  hasil_tugas_ditarik: 'Tarik Hasil Tugas Online',
  nilai_tugas_disinkronkan: 'Kirim Nilai Tugas ke Rekap Nilai',
  data_diekspor: 'Ekspor Laporan/Data',
}
