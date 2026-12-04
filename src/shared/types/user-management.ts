import type { UserRole } from '../constants/roles'

// Tipe data bersama untuk pengelolaan akun pengguna oleh Admin

export interface ManagedUserDto {
  id: string
  name: string
  email: string
  nip: string | null
  nisn: string | null
  role: UserRole
  mustChangePassword: boolean
  isHomeroomTeacher: boolean
  createdAt: string
}

export interface ManagedUserListResponse {
  items: ManagedUserDto[]
  total: number
}

// Respons saat membuat akun baru atau generate ulang kata sandi (kata sandi acak tampil satu kali)
export interface GeneratedUserPasswordResult {
  user: ManagedUserDto
  generatedPassword: string
  message: string
}
