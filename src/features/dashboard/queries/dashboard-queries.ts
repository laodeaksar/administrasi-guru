import { queryOptions, useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { DashboardSearchParams } from '@/shared/schemas/dashboard'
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
  return useQuery(dashboardQueryOptions(params))
}
