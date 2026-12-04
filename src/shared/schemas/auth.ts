import { z } from 'zod'
import { passwordSchema } from './password'

// Skema login bersama: tidak memeriksa kekuatan kata sandi saat masuk (hanya memastikan tidak kosong)
export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'Email atau NISN wajib diisi')
    .max(255, 'Email atau NISN terlalu panjang'),
  password: z
    .string()
    .min(1, 'Kata sandi wajib diisi')
    .max(255, 'Kata sandi terlalu panjang'),
})

export type LoginFormValues = z.infer<typeof loginSchema>

// Skema ganti kata sandi bersama (dipakai di layar dan divalidasi ulang di server dengan Zod)
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Kata sandi lama wajib diisi')
      .max(255, 'Kata sandi lama terlalu panjang'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Konfirmasi kata sandi baru wajib diisi'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Konfirmasi kata sandi tidak sama dengan kata sandi baru',
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'Kata sandi baru tidak boleh sama dengan kata sandi lama',
    path: ['newPassword'],
  })

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>

// Skema parameter URL opsional untuk /masuk dan /ganti-kata-sandi
export const authRedirectSearchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
})

export type AuthRedirectSearch = z.infer<typeof authRedirectSearchSchema>
