// Bentuk error seragam untuk semua komunikasi antara layar dan API server

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'SERVER_ERROR'
  | 'NETWORK_ERROR'

export interface ApiErrorOptions {
  status: number
  code: ApiErrorCode
  message: string
  fieldErrors?: Record<string, string[]>
  details?: unknown
}

export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorCode
  readonly fieldErrors?: Record<string, string[]>
  readonly details?: unknown

  constructor(options: ApiErrorOptions) {
    super(options.message)
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code
    this.fieldErrors = options.fieldErrors
    this.details = options.details
  }
}

// Memetakan kode status HTTP ke kode error standar aplikasi
export function mapStatusToErrorCode(status: number): ApiErrorCode {
  if (status === 401) return 'UNAUTHORIZED'
  if (status === 403) return 'FORBIDDEN'
  if (status === 404) return 'NOT_FOUND'
  if (status === 409) return 'CONFLICT'
  if (status === 400 || status === 422) return 'VALIDATION_ERROR'
  return 'SERVER_ERROR'
}

// Pesan error bawaan berbahasa Indonesia yang ramah bagi pengguna
export function getDefaultErrorMessage(status: number): string {
  if (status === 401) return 'Sesi login telah berakhir. Silakan masuk kembali.'
  if (status === 403) return 'Anda tidak memiliki hak akses untuk tindakan ini.'
  if (status === 404) return 'Data yang diminta tidak ditemukan.'
  if (status === 409) return 'Data yang sama sudah terdaftar.'
  if (status === 400 || status === 422) return 'Periksa kembali isian formulir Anda.'
  return 'Terjadi kendala pada server. Silakan coba beberapa saat lagi.'
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

export function isUnauthorizedError(error: unknown): boolean {
  return isApiError(error) && (error.status === 401 || error.code === 'UNAUTHORIZED')
}

export function isForbiddenError(error: unknown): boolean {
  return isApiError(error) && (error.status === 403 || error.code === 'FORBIDDEN')
}

export function getErrorMessage(error: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  if (isApiError(error)) {
    return error.message
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return fallback
}
