import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type {
  DashboardSearchParams,
  UpdateMaterialTargetsPayload,
} from '@/shared/schemas/dashboard'
import type { DashboardResponse } from '@/shared/types/dashboard'

// Kunci cache React Query khusus modul Dasbor
export const dashboardQueryKeys = {
  all: ['dashboard'] as const,
  overview: (params: DashboardSearchParams) => ['dashboard', 'overview', params] as const,
}

export function dashboardQueryOptions(params: DashboardSearchParams) {
  return queryOptions({
    queryKey: dashboardQueryKeys.overview(params),
    queryFn: () =>
      apiClient.get<DashboardResponse>('/api/dasbor', {
        query: {
          period: params.period,
          month: params.month,
          status: params.status,
          progressFilter: params.progressFilter,
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
        },
      }),
    staleTime: 30_000,
  })
}

export function useDashboardQuery(params: DashboardSearchParams) {
  return useQuery({
    ...dashboardQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useUpdateMaterialTargetsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: UpdateMaterialTargetsPayload) =>
      apiClient.put<{ updatedCount: number; message: string }>(
        '/api/dasbor/target-pertemuan',
        payload,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.all })
    },
  })
}
