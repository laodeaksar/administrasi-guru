import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { resetRouterSessionCache } from '@/lib/route-loader'
import type { ChangePasswordFormValues, LoginFormValues } from '@/shared/schemas/auth'
import type { AuthSession, AuthUser } from '@/shared/types/auth'

// Kunci query tunggal untuk fitur autentikasi agar cache konsisten dan mudah disegarkan
export const authQueryKeys = {
  all: ['auth'] as const,
  session: () => [...authQueryKeys.all, 'session'] as const,
  adminRoleCheck: () => [...authQueryKeys.all, 'admin-role-check'] as const,
}

export interface LoginResponse {
  user: AuthUser
  mustChangePassword: boolean
}

export interface ChangePasswordResponse {
  user: AuthUser
  wasForced: boolean
  message: string
}

export interface LogoutResponse {
  ok: boolean
  message: string
}

export interface AdminRoleCheckResponse {
  ok: boolean
  role: string
  message: string
}

// Query untuk membaca sesi aktif (dipakai bila dibutuhkan sinkronisasi cache di sisi layar)
export function useSessionQuery() {
  return useQuery({
    queryKey: authQueryKeys.session(),
    queryFn: () => apiClient.get<{ session: AuthSession | null }>('/api/autentikasi/sesi'),
  })
}

// Mutation masuk dengan Email (staf) atau NISN (siswa)
export function useLoginMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: LoginFormValues) =>
      apiClient.post<LoginResponse>('/api/autentikasi/masuk', payload),
    onSuccess: async () => {
      resetRouterSessionCache(queryClient)
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
    },
  })
}

// Mutation ganti kata sandi sendiri (berlaku untuk ganti wajib maupun sukarela)
export function useChangePasswordMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: ChangePasswordFormValues) =>
      apiClient.post<ChangePasswordResponse>('/api/autentikasi/ganti-kata-sandi', payload),
    onSuccess: async () => {
      resetRouterSessionCache(queryClient)
      await queryClient.invalidateQueries({ queryKey: authQueryKeys.all })
    },
  })
}

// Mutation keluar (logout) dan bersihkan seluruh cache React Query pengguna sebelumnya
export function useLogoutMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => apiClient.post<LogoutResponse>('/api/autentikasi/keluar'),
    onSuccess: () => {
      resetRouterSessionCache(queryClient)
      queryClient.clear()
    },
  })
}

// Mutation uji verifikasi peran Admin di server (untuk membuktikan middleware requireRole bekerja di server)
export function useAdminRoleCheckMutation() {
  return useMutation({
    mutationFn: () => apiClient.get<AdminRoleCheckResponse>('/api/autentikasi/cek-peran-admin'),
  })
}
