// Konstanta kategori Analisis Butir Soal (Standar Arikunto) & tab halaman /analisis-soal

export const ITEM_ANALYSIS_SOURCES = {
  ASSESSMENT: 'asesmen',
  ONLINE_ASSIGNMENT: 'tugas',
} as const

export type ItemAnalysisSource =
  (typeof ITEM_ANALYSIS_SOURCES)[keyof typeof ITEM_ANALYSIS_SOURCES]

export const ITEM_ANALYSIS_TABS = {
  ANALYSIS: 'analisis',
  REMEDIAL: 'remedial',
  ENRICHMENT: 'pengayaan',
} as const

export type ItemAnalysisTab = (typeof ITEM_ANALYSIS_TABS)[keyof typeof ITEM_ANALYSIS_TABS]

export const ANALYSIS_DIFFICULTY_CATEGORIES = [
  'sukar',
  'sedang',
  'mudah',
  'belum_cukup_data',
] as const

export type AnalysisDifficultyCategory = (typeof ANALYSIS_DIFFICULTY_CATEGORIES)[number]

export const ANALYSIS_DIFFICULTY_LABELS: Record<AnalysisDifficultyCategory, string> = {
  sukar: 'Sukar',
  sedang: 'Sedang',
  mudah: 'Mudah',
  belum_cukup_data: 'Belum Cukup Data',
}

export const ANALYSIS_DIFFICULTY_RANGES: Record<
  Exclude<AnalysisDifficultyCategory, 'belum_cukup_data'>,
  string
> = {
  sukar: '0,00 – 0,30',
  sedang: '0,31 – 0,70',
  mudah: '0,71 – 1,00',
}

export const ANALYSIS_DISCRIMINATION_CATEGORIES = [
  'sangat_jelek',
  'jelek',
  'cukup',
  'baik',
  'sangat_baik',
  'belum_cukup_data',
] as const

export type AnalysisDiscriminationCategory = (typeof ANALYSIS_DISCRIMINATION_CATEGORIES)[number]

export const ANALYSIS_DISCRIMINATION_LABELS: Record<AnalysisDiscriminationCategory, string> = {
  sangat_jelek: 'Sangat Jelek (Buang)',
  jelek: 'Jelek',
  cukup: 'Cukup',
  baik: 'Baik',
  sangat_baik: 'Sangat Baik',
  belum_cukup_data: 'Belum Cukup Data',
}

export const ANALYSIS_DISCRIMINATION_RANGES: Record<
  Exclude<AnalysisDiscriminationCategory, 'belum_cukup_data'>,
  string
> = {
  sangat_jelek: '< 0,00',
  jelek: '0,00 – 0,20',
  cukup: '0,21 – 0,40',
  baik: '0,41 – 0,70',
  sangat_baik: '0,71 – 1,00',
}

export const ANALYSIS_DIFFICULTY_FILTER_OPTIONS = [
  { value: 'sukar', label: 'Sukar (0,00 – 0,30)' },
  { value: 'sedang', label: 'Sedang (0,31 – 0,70)' },
  { value: 'mudah', label: 'Mudah (0,71 – 1,00)' },
] as const

export const ANALYSIS_DISCRIMINATION_FILTER_OPTIONS = [
  { value: 'sangat_baik', label: 'Sangat Baik (0,71 – 1,00)' },
  { value: 'baik', label: 'Baik (0,41 – 0,70)' },
  { value: 'cukup', label: 'Cukup (0,21 – 0,40)' },
  { value: 'jelek', label: 'Jelek (0,00 – 0,20)' },
  { value: 'sangat_jelek', label: 'Sangat Jelek (< 0,00)' },
] as const
