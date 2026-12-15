import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type {
  CreateManagedUserFormValues,
  UserManagementSearchParams,
} from '@/shared/schemas/user-management'
import type {
  GeneratedUserPasswordResult,
  ManagedUserListResponse,
} from '@/shared/types/user-management'

// Kunci query terpusat untuk pengelolaan akun pengguna oleh Admin
export const userManagementQueryKeys = {
  all: ['user-management'] as const,
  list: (params: UserManagementSearchParams) =>
    [...userManagementQueryKeys.all, 'list', params] as const,
}

export function managedUsersQueryOptions(params: UserManagementSearchParams) {
  return queryOptions({
    queryKey: userManagementQueryKeys.list(params),
    queryFn: () =>
      apiClient.get<ManagedUserListResponse>('/api/pengaturan/pengguna', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          role: params.role,
        },
      }),
  })
}

export function useManagedUsersQuery(params: UserManagementSearchParams) {
  return useQuery({
    ...managedUsersQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateManagedUserMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateManagedUserFormValues) =>
      apiClient.post<GeneratedUserPasswordResult>('/api/pengaturan/pengguna', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: userManagementQueryKeys.all })
    },
  })
}

export function useRegenerateUserPasswordMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (userId: string) =>
      apiClient.post<GeneratedUserPasswordResult>(
        `/api/pengaturan/pengguna/${userId}/generate-ulang-kata-sandi`,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: userManagementQueryKeys.all })
    },
  })
}
