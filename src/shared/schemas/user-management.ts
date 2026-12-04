import { z } from 'zod'
import { createTableSearchSchema } from './table-search'

// Peran akun yang dapat dibuat Admin pada Tahap 3 (akun Siswa ditambahkan pada Tahap 4)
export const STAFF_ROLE_OPTIONS = [
  { value: 'guru', label: 'Guru' },
  { value: 'kepala_sekolah', label: 'Kepala Sekolah' },
  { value: 'admin', label: 'Admin' },
] as const

export const USER_ROLE_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua Peran' },
  { value: 'admin', label: 'Admin' },
  { value: 'kepala_sekolah', label: 'Kepala Sekolah' },
  { value: 'guru', label: 'Guru' },
  { value: 'siswa', label: 'Siswa' },
] as const

// Skema pembuatan akun staf oleh Admin (kata sandi di-generate acak di server)
export const createManagedUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter')
    .max(120, 'Nama lengkap maksimal 120 karakter'),
  email: z
    .string()
    .trim()
    .min(1, 'Alamat email wajib diisi')
    .email('Format alamat email tidak valid')
    .max(255, 'Alamat email terlalu panjang')
    .transform((value) => value.toLowerCase()),
  role: z.enum(['admin', 'kepala_sekolah', 'guru'], {
    error: 'Peran akun wajib dipilih',
  }),
  nip: z
    .string()
    .trim()
    .max(30, 'NIP maksimal 30 karakter')
    .refine(
      (value) => value === '' || /^[0-9\s.-]+$/.test(value),
      'NIP hanya boleh berisi angka, spasi, titik, atau tanda hubung',
    ),
})

export type CreateManagedUserFormValues = z.infer<typeof createManagedUserSchema>

// Skema pencarian & filter URL untuk daftar akun pengguna (/pengaturan/pengguna)
export const userManagementSearchSchema = createTableSearchSchema({
  sortBy: 'name',
  sortDir: 'asc',
  pageSize: 10,
}).extend({
  role: z
    .enum(['all', 'admin', 'kepala_sekolah', 'guru', 'siswa'])
    .optional()
    .default('all')
    .catch('all'),
})

export type UserManagementSearchParams = z.infer<typeof userManagementSearchSchema>
