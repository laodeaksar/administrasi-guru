import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { AuditLogSearchParams } from '@/shared/schemas/audit-log'
import type { AuditLogListResponseDto } from '@/shared/types/audit-log'

// Kunci query terpusat untuk Log Audit (baca-saja, khusus Admin & Kepala Sekolah)
export const auditLogQueryKeys = {
  all: ['audit-log'] as const,
  list: (params: AuditLogSearchParams) => [...auditLogQueryKeys.all, 'list', params] as const,
}

export function auditLogsQueryOptions(params: AuditLogSearchParams) {
  return queryOptions({
    queryKey: auditLogQueryKeys.list(params),
    queryFn: () =>
      apiClient.get<AuditLogListResponseDto>('/api/audit-log', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          action: params.action,
          actorRole: params.actorRole,
          dateFrom: params.dateFrom,
          dateTo: params.dateTo,
        },
      }),
  })
}

export function useAuditLogsQuery(params: AuditLogSearchParams) {
  return useQuery({
    ...auditLogsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}
