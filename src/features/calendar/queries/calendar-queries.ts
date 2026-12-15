import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type {
  AcademicCalendarPayload,
  AdminCalendarSearchParams,
  CalendarViewSearchParams,
} from '@/shared/schemas/calendar'
import type {
  AcademicCalendarEventDto,
  AcademicCalendarOverviewResponse,
  AdminCalendarListResponse,
} from '@/shared/types/calendar'

// Kunci query terpusat untuk fitur Kalender Akademik
export const calendarQueryKeys = {
  all: ['academic-calendar'] as const,
  overview: (params: Pick<CalendarViewSearchParams, 'academicYearId' | 'type'>) =>
    [...calendarQueryKeys.all, 'overview', params] as const,
  adminList: (params: AdminCalendarSearchParams) =>
    [...calendarQueryKeys.all, 'admin-list', params] as const,
}

export function calendarOverviewQueryOptions(
  params: Pick<CalendarViewSearchParams, 'academicYearId' | 'type'>,
) {
  return queryOptions({
    queryKey: calendarQueryKeys.overview(params),
    queryFn: () =>
      apiClient.get<AcademicCalendarOverviewResponse>('/api/kalender-akademik', {
        query: {
          academicYearId: params.academicYearId,
          type: params.type,
        },
      }),
  })
}

export function useCalendarOverviewQuery(
  params: Pick<CalendarViewSearchParams, 'academicYearId' | 'type'>,
) {
  return useQuery({
    ...calendarOverviewQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function adminCalendarQueryOptions(params: AdminCalendarSearchParams) {
  return queryOptions({
    queryKey: calendarQueryKeys.adminList(params),
    queryFn: () =>
      apiClient.get<AdminCalendarListResponse>('/api/pengaturan/kalender-akademik', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          academicYearId: params.academicYearId,
          type: params.type,
        },
      }),
  })
}

export function useAdminCalendarQuery(params: AdminCalendarSearchParams) {
  return useQuery({
    ...adminCalendarQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

async function invalidateCalendarAndConnectedQueries(
  queryClient: ReturnType<typeof useQueryClient>,
) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: calendarQueryKeys.all }),
    queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    queryClient.invalidateQueries({ queryKey: ['schedule'] }),
    queryClient.invalidateQueries({ queryKey: ['journal'] }),
    queryClient.invalidateQueries({ queryKey: ['teaching-documents'] }),
  ])
}

export function useCreateCalendarEventMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: AcademicCalendarPayload) =>
      apiClient.post<{ item: AcademicCalendarEventDto; message: string }>(
        '/api/pengaturan/kalender-akademik',
        payload,
      ),
    onSuccess: async () => {
      await invalidateCalendarAndConnectedQueries(queryClient)
    },
  })
}

export function useUpdateCalendarEventMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AcademicCalendarPayload }) =>
      apiClient.put<{ item: AcademicCalendarEventDto; message: string }>(
        `/api/pengaturan/kalender-akademik/${id}`,
        payload,
      ),
    onSuccess: async () => {
      await invalidateCalendarAndConnectedQueries(queryClient)
    },
  })
}

export function useDeleteCalendarEventMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(
        `/api/pengaturan/kalender-akademik/${id}`,
      ),
    onSuccess: async () => {
      await invalidateCalendarAndConnectedQueries(queryClient)
    },
  })
}
