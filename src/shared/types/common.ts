// Tipe dasar bersama yang dipakai oleh layar dan server

export type ThemeMode = 'light' | 'dark'

export type ThemePreference = ThemeMode | 'system'

export type ToastVariant = 'success' | 'error' | 'warning' | 'info'

export type ConfirmVariant = 'danger' | 'warning' | 'info'

export type SortDirection = 'asc' | 'desc'

export interface TableSearchParams {
  search: string
  sortBy: string
  sortDir: SortDirection
  page: number
  pageSize: number
}

// Tipe dasar pilihan penugasan mengajar yang dipakai ulang lintas fitur
export interface BaseAssignmentOptionDto {
  id: string
  classId: string
  className: string
  subjectCode: string
  subjectName: string
  teacherName: string
  label: string
}

// Varian lengkap pilihan penugasan mengajar termasuk referensi ID mata pelajaran dan guru
export interface FullAssignmentOptionDto extends BaseAssignmentOptionDto {
  subjectId: string
  teacherId: string
}
