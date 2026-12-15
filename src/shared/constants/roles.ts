// Daftar peran akun sesuai PRD bagian 6 dan ARCHITECTURE bagian 4
// Wali Kelas bukan peran akun, melainkan ditentukan dari kolom wali kelas pada tabel kelas

export const USER_ROLES = {
  ADMIN: 'admin',
  HEADMASTER: 'kepala_sekolah',
  TEACHER: 'guru',
  STUDENT: 'siswa',
} as const

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES]

export const USER_ROLE_VALUES = [
  USER_ROLES.ADMIN,
  USER_ROLES.HEADMASTER,
  USER_ROLES.TEACHER,
  USER_ROLES.STUDENT,
] as const

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  kepala_sekolah: 'Kepala Sekolah',
  guru: 'Guru',
  siswa: 'Siswa',
}

// Konstanta kunci penyimpanan tema (cookie dan localStorage) agar sinkron antara SSR dan browser
export const THEME_COOKIE_NAME = 'kasiaar_theme'
export const THEME_STORAGE_KEY = 'kasiaar_theme'
