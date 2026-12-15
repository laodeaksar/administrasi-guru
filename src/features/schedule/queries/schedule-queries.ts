import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { REFERENCE_QUERY_STALE_TIME_MS } from '@/lib/route-loader'
import type {
  TeachingScheduleFormValues,
  TeachingScheduleSearchParams,
} from '@/shared/schemas/schedule'
import type {
  ScheduleOptionsResponse,
  TeachingScheduleDto,
  TeachingScheduleListResponse,
} from '@/shared/types/schedule'

// Kunci query terpusat untuk fitur Jadwal Mengajar
export const scheduleQueryKeys = {
  all: ['schedule'] as const,
  options: () => [...scheduleQueryKeys.all, 'options'] as const,
  list: (params: TeachingScheduleSearchParams) =>
    [...scheduleQueryKeys.all, 'list', params] as const,
}

export function scheduleOptionsQueryOptions() {
  return queryOptions({
    queryKey: scheduleQueryKeys.options(),
    queryFn: () => apiClient.get<ScheduleOptionsResponse>('/api/jadwal-mengajar/opsi'),
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useScheduleOptionsQuery() {
  return useQuery(scheduleOptionsQueryOptions())
}

export function teachingSchedulesQueryOptions(params: TeachingScheduleSearchParams) {
  return queryOptions({
    queryKey: scheduleQueryKeys.list(params),
    queryFn: () =>
      apiClient.get<TeachingScheduleListResponse>('/api/jadwal-mengajar', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          day: params.day,
          classId: params.classId,
          teacherId: params.teacherId,
        },
      }),
  })
}

export function useTeachingSchedulesQuery(params: TeachingScheduleSearchParams) {
  return useQuery({
    ...teachingSchedulesQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateTeachingScheduleMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: TeachingScheduleFormValues) =>
      apiClient.post<{ item: TeachingScheduleDto; message: string }>(
        '/api/jadwal-mengajar',
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['master-data'] }),
        queryClient.invalidateQueries({ queryKey: ['teaching-documents'] }),
      ])
    },
  })
}

export function useUpdateTeachingScheduleMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TeachingScheduleFormValues }) =>
      apiClient.put<{ item: TeachingScheduleDto; message: string }>(
        `/api/jadwal-mengajar/${id}`,
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['master-data'] }),
        queryClient.invalidateQueries({ queryKey: ['teaching-documents'] }),
      ])
    },
  })
}

export function useDeleteTeachingScheduleMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/jadwal-mengajar/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: scheduleQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['master-data'] }),
        queryClient.invalidateQueries({ queryKey: ['teaching-documents'] }),
      ])
    },
  })
}
