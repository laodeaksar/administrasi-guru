// Konstanta bersama untuk data dasar akademik dan jadwal mengajar

export const STUDENT_GENDERS = {
  MALE: 'L',
  FEMALE: 'P',
} as const

export type StudentGender = (typeof STUDENT_GENDERS)[keyof typeof STUDENT_GENDERS]

export const STUDENT_GENDER_LABELS: Record<StudentGender, string> = {
  L: 'Laki-laki',
  P: 'Perempuan',
}

export const STUDENT_GENDER_OPTIONS = [
  { value: 'L', label: 'Laki-laki' },
  { value: 'P', label: 'Perempuan' },
] as const

export const STUDENT_STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua Status' },
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Nonaktif' },
] as const

export const STUDENT_ACCOUNT_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua Akun' },
  { value: 'has_account', label: 'Sudah Punya Akun' },
  { value: 'no_account', label: 'Belum Punya Akun' },
] as const

export const DAY_OF_WEEK_LABELS: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
}

export const DAY_OF_WEEK_OPTIONS = [
  { value: '1', label: 'Senin' },
  { value: '2', label: 'Selasa' },
  { value: '3', label: 'Rabu' },
  { value: '4', label: 'Kamis' },
  { value: '5', label: 'Jumat' },
  { value: '6', label: 'Sabtu' },
  { value: '7', label: 'Minggu' },
] as const

// Tab filter hari pada halaman Jadwal Mengajar (0 = Semua Hari, 1..6 = Senin..Sabtu, 7 = Minggu)
export const SCHEDULE_DAY_TABS = [
  { value: '0', label: 'Semua Hari' },
  { value: '1', label: 'Senin' },
  { value: '2', label: 'Selasa' },
  { value: '3', label: 'Rabu' },
  { value: '4', label: 'Kamis' },
  { value: '5', label: 'Jumat' },
  { value: '6', label: 'Sabtu' },
  { value: '7', label: 'Minggu' },
] as const

// Daftar pilihan hari pada form Jadwal Mengajar mengikuti pola hari masuk sekolah (5 = Senin–Jumat, 6 = Senin–Sabtu)
export function getDayOfWeekOptions(schoolDaysPerWeek: number) {
  const maxDay = schoolDaysPerWeek === 6 ? 6 : 5
  return DAY_OF_WEEK_OPTIONS.filter((opt) => Number(opt.value) <= maxDay)
}

// Daftar tab filter hari mengikuti pola hari masuk sekolah + tetap menampilkan hari lama jika masih ada jadwal tersisa
export function getScheduleDayTabs(
  schoolDaysPerWeek: number,
  extraDays?: ReadonlySet<number>,
) {
  const maxDay = schoolDaysPerWeek === 6 ? 6 : 5
  return SCHEDULE_DAY_TABS.filter((tab) => {
    const dayNum = Number(tab.value)
    return dayNum === 0 || dayNum <= maxDay || Boolean(extraDays?.has(dayNum))
  })
}

// Status presensi siswa sesuai PRD & tabel presensi_siswa
export const ATTENDANCE_STATUSES = {
  PRESENT: 'hadir',
  SICK: 'sakit',
  EXCUSED: 'izin',
  ABSENT: 'alpa',
} as const

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[keyof typeof ATTENDANCE_STATUSES]

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  hadir: 'Hadir',
  sakit: 'Sakit',
  izin: 'Izin',
  alpa: 'Alpa',
}

export const ATTENDANCE_STATUS_SHORT_LABELS: Record<AttendanceStatus, string> = {
  hadir: 'H',
  sakit: 'S',
  izin: 'I',
  alpa: 'A',
}

export const ATTENDANCE_STATUS_OPTIONS = [
  { value: 'hadir', label: 'Hadir' },
  { value: 'sakit', label: 'Sakit' },
  { value: 'izin', label: 'Izin' },
  { value: 'alpa', label: 'Alpa' },
] as const

export const ATTENDANCE_PERIOD_TABS = [
  { value: 'semester', label: 'Per Semester' },
  { value: 'month', label: 'Per Bulan' },
] as const

// Jenis kategori penilaian sesuai Kurikulum Merdeka & tabel kategori_penilaian
export const ASSESSMENT_TYPES = {
  FORMATIVE: 'formatif',
  SUMMATIVE: 'sumatif',
} as const

export type AssessmentType = (typeof ASSESSMENT_TYPES)[keyof typeof ASSESSMENT_TYPES]

export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  formatif: 'Formatif',
  sumatif: 'Sumatif',
}

export const ASSESSMENT_TYPE_OPTIONS = [
  { value: 'formatif', label: 'Formatif (Tugas Harian / Kuis)' },
  { value: 'sumatif', label: 'Sumatif (STS / SAS / Lingkup Materi)' },
] as const

export const GRADE_VIEW_TABS = [
  { value: 'assessments', label: 'Daftar Asesmen' },
  { value: 'recap', label: 'Rekap Nilai Akhir' },
] as const

export const HOMEROOM_VIEW_TABS = [
  { value: 'grades', label: 'Rekap Nilai' },
  { value: 'attendance', label: 'Rekap Presensi' },
] as const
