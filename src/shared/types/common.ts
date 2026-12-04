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
