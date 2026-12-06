import type { UserRole } from '../constants/roles'

// Data pengguna yang aman dikirim ke layar dan router context (tanpa kata sandi)
export interface AuthUser {
  id: string
  name: string
  email: string
  nip: string | null
  nisn: string | null
  role: UserRole
  mustChangePassword: boolean
  isHomeroomTeacher: boolean
}

// Data sesi aktif yang dibagikan sekali lewat createRootRouteWithContext
export interface AuthSession {
  sessionId: string
  expiresAt: string
  user: AuthUser
  adminResetFlagActive?: boolean
}

// Memastikan tujuan redirect setelah login/ganti sandi aman (hanya path lokal diawali satu '/')
export function sanitizeRedirectPath(rawPath: string | undefined, fallback = '/dasbor'): string {
  if (!rawPath) return fallback
  const trimmed = rawPath.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback
  }
  return trimmed
}
