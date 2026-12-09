// Kategori catatan sikap dan konseling siswa sesuai PRD Tahap 2
export const ATTITUDE_CATEGORIES = {
  POSITIVE: 'positif',
  VIOLATION: 'pelanggaran',
  COUNSELING: 'konseling',
} as const

export type AttitudeCategory = (typeof ATTITUDE_CATEGORIES)[keyof typeof ATTITUDE_CATEGORIES]

export const ATTITUDE_CATEGORY_LABELS: Record<AttitudeCategory, string> = {
  [ATTITUDE_CATEGORIES.POSITIVE]: 'Positif',
  [ATTITUDE_CATEGORIES.VIOLATION]: 'Pelanggaran',
  [ATTITUDE_CATEGORIES.COUNSELING]: 'Konseling',
}

export const ATTITUDE_CATEGORY_DESCRIPTIONS: Record<AttitudeCategory, string> = {
  [ATTITUDE_CATEGORIES.POSITIVE]: 'Perkembangan karakter baik atau prestasi non-akademik',
  [ATTITUDE_CATEGORIES.VIOLATION]: 'Pelanggaran tata tertib sekolah atau disiplin kelas',
  [ATTITUDE_CATEGORIES.COUNSELING]: 'Sesi bimbingan dan konseling siswa (terbatas untuk pihak berwenang)',
}

export const ATTITUDE_CATEGORY_OPTIONS: ReadonlyArray<{
  value: AttitudeCategory
  label: string
}> = [
  { value: ATTITUDE_CATEGORIES.POSITIVE, label: ATTITUDE_CATEGORY_LABELS.positif },
  { value: ATTITUDE_CATEGORIES.VIOLATION, label: ATTITUDE_CATEGORY_LABELS.pelanggaran },
  { value: ATTITUDE_CATEGORIES.COUNSELING, label: ATTITUDE_CATEGORY_LABELS.konseling },
]
