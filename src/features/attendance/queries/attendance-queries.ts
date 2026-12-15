import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { AttendanceRecapSearchParams } from '@/shared/schemas/attendance'
import type { AttendanceRecapResponse } from '@/shared/types/attendance'

// Kunci query terpusat untuk fitur Rekap Presensi (/presensi)
export const attendanceQueryKeys = {
  all: ['attendance'] as const,
  recap: (params: AttendanceRecapSearchParams) =>
    [...attendanceQueryKeys.all, 'recap', params] as const,
}

export function attendanceRecapQueryOptions(params: AttendanceRecapSearchParams) {
  return queryOptions({
    queryKey: attendanceQueryKeys.recap(params),
    queryFn: () =>
      apiClient.get<AttendanceRecapResponse>('/api/presensi', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          period: params.period,
          month: params.month,
          classId: params.classId,
          subjectAssignmentId: params.subjectAssignmentId,
        },
      }),
  })
}

export function useAttendanceRecapQuery(params: AttendanceRecapSearchParams) {
  return useQuery({
    ...attendanceRecapQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}
