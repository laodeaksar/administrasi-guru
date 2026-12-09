// Konstanta domain untuk fitur Perangkat Ajar (Tahap 3 — Tahap A & B: CP/ATP, Modul Ajar, Prota, Prosem)

export const TEACHING_DOCUMENT_TYPES = {
  CP_ATP: 'cp_atp',
  MODUL_AJAR: 'modul_ajar',
  PROTA: 'prota',
  PROSEM: 'prosem',
  LKPD: 'lkpd',
} as const

export type TeachingDocumentType =
  (typeof TEACHING_DOCUMENT_TYPES)[keyof typeof TEACHING_DOCUMENT_TYPES]

// Jenis perangkat ajar yang aktif (Tahap A: CP/ATP & Modul Ajar; Tahap B: Prota & Prosem)
export const ACTIVE_TEACHING_DOCUMENT_TYPES = [
  TEACHING_DOCUMENT_TYPES.CP_ATP,
  TEACHING_DOCUMENT_TYPES.MODUL_AJAR,
  TEACHING_DOCUMENT_TYPES.PROTA,
  TEACHING_DOCUMENT_TYPES.PROSEM,
] as const

export type ActiveTeachingDocumentType = (typeof ACTIVE_TEACHING_DOCUMENT_TYPES)[number]

// Alias kompatibilitas untuk impor lama Tahap A
export const STAGE_A_TEACHING_DOCUMENT_TYPES = ACTIVE_TEACHING_DOCUMENT_TYPES
export type StageATeachingDocumentType = ActiveTeachingDocumentType

export const TEACHING_DOCUMENT_TYPE_LABELS: Record<TeachingDocumentType, string> = {
  cp_atp: 'CP & ATP',
  modul_ajar: 'Modul Ajar',
  prota: 'Program Tahunan (Prota)',
  prosem: 'Program Semester (Prosem)',
  lkpd: 'LKPD',
}

export const TEACHING_DOCUMENT_TYPE_SHORT_LABELS: Record<TeachingDocumentType, string> = {
  cp_atp: 'CP & ATP',
  modul_ajar: 'Modul Ajar',
  prota: 'Prota',
  prosem: 'Prosem',
  lkpd: 'LKPD',
}

export const ACTIVE_DOCUMENT_TYPE_OPTIONS: ReadonlyArray<{
  value: ActiveTeachingDocumentType
  label: string
  description: string
}> = [
  {
    value: TEACHING_DOCUMENT_TYPES.CP_ATP,
    label: TEACHING_DOCUMENT_TYPE_LABELS.cp_atp,
    description: 'Rumusan Capaian Pembelajaran & urutan Tujuan Pembelajaran beserta alokasi JP.',
  },
  {
    value: TEACHING_DOCUMENT_TYPES.MODUL_AJAR,
    label: TEACHING_DOCUMENT_TYPE_LABELS.modul_ajar,
    description: 'Rencana pembelajaran lengkap (Informasi Umum, Komponen Inti, Asesmen, & Lampiran).',
  },
  {
    value: TEACHING_DOCUMENT_TYPES.PROTA,
    label: TEACHING_DOCUMENT_TYPE_LABELS.prota,
    description: 'Pemetaan alokasi JP sepanjang tahun ajaran (Semester Ganjil & Genap) mengacu hari efektif.',
  },
  {
    value: TEACHING_DOCUMENT_TYPES.PROSEM,
    label: TEACHING_DOCUMENT_TYPE_LABELS.prosem,
    description: 'Distribusi materi, jumlah pertemuan, dan jadwal minggu per bulan berbasis kalender akademik.',
  },
]

export const STAGE_A_DOCUMENT_TYPE_OPTIONS = ACTIVE_DOCUMENT_TYPE_OPTIONS

export const TEACHING_DOCUMENT_STATUSES = {
  DRAFT: 'draft',
  WAITING_REVIEW: 'menunggu_review',
  APPROVED: 'disetujui',
} as const

export type TeachingDocumentStatus =
  (typeof TEACHING_DOCUMENT_STATUSES)[keyof typeof TEACHING_DOCUMENT_STATUSES]

export const TEACHING_DOCUMENT_STATUS_LABELS: Record<TeachingDocumentStatus, string> = {
  draft: 'Draft',
  menunggu_review: 'Menunggu Review',
  disetujui: 'Disetujui',
}

export const TEACHING_DOCUMENT_STATUS_OPTIONS: ReadonlyArray<{
  value: TeachingDocumentStatus
  label: string
}> = [
  { value: TEACHING_DOCUMENT_STATUSES.DRAFT, label: TEACHING_DOCUMENT_STATUS_LABELS.draft },
  {
    value: TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW,
    label: TEACHING_DOCUMENT_STATUS_LABELS.menunggu_review,
  },
  { value: TEACHING_DOCUMENT_STATUSES.APPROVED, label: TEACHING_DOCUMENT_STATUS_LABELS.disetujui },
]

// Fase Kurikulum Merdeka (Kemendikbudristek)
export const CURRICULUM_PHASES = [
  'Fase A',
  'Fase B',
  'Fase C',
  'Fase D',
  'Fase E',
  'Fase F',
] as const

export type CurriculumPhase = (typeof CURRICULUM_PHASES)[number]

export const CURRICULUM_PHASE_OPTIONS: ReadonlyArray<{ value: CurriculumPhase; label: string }> = [
  { value: 'Fase A', label: 'Fase A (Kelas I–II SD)' },
  { value: 'Fase B', label: 'Fase B (Kelas III–IV SD)' },
  { value: 'Fase C', label: 'Fase C (Kelas V–VI SD)' },
  { value: 'Fase D', label: 'Fase D (Kelas VII–IX SMP)' },
  { value: 'Fase E', label: 'Fase E (Kelas X SMA/SMK)' },
  { value: 'Fase F', label: 'Fase F (Kelas XI–XII SMA/SMK)' },
]

// 6 Dimensi Profil Pelajar Pancasila (Standar Kurikulum Merdeka)
export const PROFIL_PELAJAR_PANCASILA_DIMENSIONS = [
  'Beriman, Bertakwa kepada Tuhan YME, dan Berakhlak Mulia',
  'Berkebinekaan Global',
  'Bergotong Royong',
  'Mandiri',
  'Bernalar Kritis',
  'Kreatif',
] as const

export const PROSEM_WEEK_SLOTS = [1, 2, 3, 4, 5] as const
export type ProsemWeekSlot = (typeof PROSEM_WEEK_SLOTS)[number]

export const PROTA_SEMESTER_OPTIONS: ReadonlyArray<{ value: 'ganjil' | 'genap'; label: string }> = [
  { value: 'ganjil', label: 'Semester Ganjil' },
  { value: 'genap', label: 'Semester Genap' },
]

// Durasi 1 JP standar Kemendikbudristek berdasarkan jenjang pendidikan (untuk saran JP/minggu dari Jadwal Mengajar)
export function getDefaultJpMinutesByEducationLevel(
  educationLevel: string | null | undefined,
): number {
  const normalized = (educationLevel ?? '').trim().toUpperCase()
  if (normalized.includes('SD') || normalized.includes('MI')) {
    return 35
  }
  if (normalized.includes('SMA') || normalized.includes('SMK') || normalized.includes('MA')) {
    return 45
  }
  return 40
}

export function isActiveTeachingDocumentType(value: string): value is ActiveTeachingDocumentType {
  return (ACTIVE_TEACHING_DOCUMENT_TYPES as ReadonlyArray<string>).includes(value)
}
