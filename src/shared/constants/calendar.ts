// Konstanta bersama untuk fitur Kalender Akademik (Tahap 2 Aktif)

// Pola hari masuk sekolah yang didukung (bawaan: 5 hari Senin–Jumat, dapat diubah Admin ke 6 hari Senin–Sabtu)
export const DEFAULT_SCHOOL_DAYS_PER_WEEK = 5 as const
export const SCHOOL_DAYS_PER_WEEK = DEFAULT_SCHOOL_DAYS_PER_WEEK

export type SchoolDaysPerWeek = 5 | 6

export function normalizeSchoolDaysPerWeek(value: number | null | undefined): SchoolDaysPerWeek {
  return value === 6 ? 6 : 5
}

export function getSchoolDaysRangeLabel(schoolDaysPerWeek: number): string {
  return schoolDaysPerWeek === 6 ? 'Senin–Sabtu' : 'Senin–Jumat'
}

export function getSchoolDaysFullRangeLabel(schoolDaysPerWeek: number): string {
  return schoolDaysPerWeek === 6 ? 'Senin sampai Sabtu' : 'Senin sampai Jumat'
}

export const SCHOOL_DAYS_PER_WEEK_OPTIONS = [
  {
    value: '5',
    label: 'Senin–Jumat (5 Hari)',
    description: 'Sabtu & Minggu ditandai sebagai libur akhir pekan.',
  },
  {
    value: '6',
    label: 'Senin–Sabtu (6 Hari)',
    description: 'Hanya Minggu yang ditandai sebagai libur akhir pekan.',
  },
] as const

export const CALENDAR_EVENT_TYPES = {
  NATIONAL_HOLIDAY: 'libur_nasional',
  SCHOOL_HOLIDAY: 'libur_sekolah',
  NON_LEARNING_ACTIVITY: 'kegiatan_non_belajar',
} as const

export type AcademicCalendarEventType =
  (typeof CALENDAR_EVENT_TYPES)[keyof typeof CALENDAR_EVENT_TYPES]

export const CALENDAR_EVENT_LABELS: Record<AcademicCalendarEventType, string> = {
  libur_nasional: 'Libur Nasional',
  libur_sekolah: 'Libur Sekolah',
  kegiatan_non_belajar: 'Kegiatan Non-Belajar',
}

export const CALENDAR_EVENT_SHORT_LABELS: Record<AcademicCalendarEventType, string> = {
  libur_nasional: 'Libur Nasional',
  libur_sekolah: 'Libur Sekolah',
  kegiatan_non_belajar: 'Non-Belajar',
}

export const CALENDAR_EVENT_DESCRIPTIONS: Record<AcademicCalendarEventType, string> = {
  libur_nasional: 'Tanggal merah nasional atau cuti bersama resmi. Mengurangi hari efektif sekolah.',
  libur_sekolah:
    'Libur khusus sekolah atau libur akhir/awal semester. Mengurangi hari efektif sekolah.',
  kegiatan_non_belajar:
    'Kegiatan sekolah tanpa pembelajaran di kelas (misalnya MPLS, class meeting, pembagian rapor). Tidak mengurangi hari efektif.',
}

export const CALENDAR_EVENT_OPTIONS = [
  { value: CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY, label: 'Libur Nasional' },
  { value: CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY, label: 'Libur Sekolah' },
  { value: CALENDAR_EVENT_TYPES.NON_LEARNING_ACTIVITY, label: 'Kegiatan Non-Belajar' },
] as const

export const CALENDAR_EVENT_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua Jenis' },
  { value: CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY, label: 'Libur Nasional' },
  { value: CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY, label: 'Libur Sekolah' },
  { value: CALENDAR_EVENT_TYPES.NON_LEARNING_ACTIVITY, label: 'Kegiatan Non-Belajar' },
] as const

// Keputusan Project Owner: hanya Libur Nasional & Libur Sekolah yang mengurangi hari efektif dan menandai hari libur
export function isHolidayCalendarType(type: AcademicCalendarEventType): boolean {
  return (
    type === CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY ||
    type === CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY
  )
}
