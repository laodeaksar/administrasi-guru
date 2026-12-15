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
  JournalSearchParams,
  SaveJournalWithAttendancePayload,
} from '@/shared/schemas/journal'
import type {
  JournalOptionsResponse,
  JournalPreparationResponse,
  TeachingJournalDetailDto,
  TeachingJournalListResponse,
} from '@/shared/types/journal'

// Kunci query terpusat untuk fitur Jurnal Mengajar
export const journalQueryKeys = {
  all: ['journals'] as const,
  options: () => [...journalQueryKeys.all, 'options'] as const,
  list: (params: JournalSearchParams) => [...journalQueryKeys.all, 'list', params] as const,
  preparation: (subjectAssignmentId: string, date: string) =>
    [...journalQueryKeys.all, 'preparation', subjectAssignmentId, date] as const,
  detail: (id: string) => [...journalQueryKeys.all, 'detail', id] as const,
}

export function journalOptionsQueryOptions() {
  return queryOptions({
    queryKey: journalQueryKeys.options(),
    queryFn: () => apiClient.get<JournalOptionsResponse>('/api/jurnal-mengajar/opsi'),
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useJournalOptionsQuery() {
  return useQuery(journalOptionsQueryOptions())
}

export function teachingJournalsQueryOptions(params: JournalSearchParams) {
  return queryOptions({
    queryKey: journalQueryKeys.list(params),
    queryFn: () =>
      apiClient.get<TeachingJournalListResponse>('/api/jurnal-mengajar', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          subjectAssignmentId: params.subjectAssignmentId,
          classId: params.classId,
          teacherId: params.teacherId,
          dateFrom: params.dateFrom,
          dateTo: params.dateTo,
        },
      }),
  })
}

export function useTeachingJournalsQuery(params: JournalSearchParams) {
  return useQuery({
    ...teachingJournalsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function journalPreparationQueryOptions(subjectAssignmentId: string, date: string) {
  return queryOptions({
    queryKey: journalQueryKeys.preparation(subjectAssignmentId, date),
    queryFn: () =>
      apiClient.get<JournalPreparationResponse>('/api/jurnal-mengajar/persiapan', {
        query: {
          subjectAssignmentId,
          date,
        },
      }),
  })
}

export function useJournalPreparationQuery(subjectAssignmentId: string, date: string) {
  const isReady = Boolean(subjectAssignmentId && /^\d{4}-\d{2}-\d{2}$/.test(date))
  return useQuery({
    ...journalPreparationQueryOptions(subjectAssignmentId, date),
    enabled: isReady,
  })
}

export function teachingJournalDetailQueryOptions(id: string) {
  return queryOptions({
    queryKey: journalQueryKeys.detail(id),
    queryFn: () => apiClient.get<TeachingJournalDetailDto>(`/api/jurnal-mengajar/${id}`),
  })
}

export function useTeachingJournalDetailQuery(id: string | null) {
  return useQuery({
    ...teachingJournalDetailQueryOptions(id ?? ''),
    enabled: Boolean(id),
  })
}

export interface SaveJournalResult {
  id: string
  mode: 'created' | 'updated'
  message: string
}

// Simpan atomik jurnal mengajar beserta presensi semua siswa di kelas terkait
export function useSaveJournalWithAttendanceMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SaveJournalWithAttendancePayload) =>
      apiClient.post<SaveJournalResult>('/api/jurnal-mengajar/simpan', payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: journalQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['attendance'] }),
      ])
    },
  })
}

export function useDeleteJournalMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/jurnal-mengajar/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: journalQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['attendance'] }),
      ])
    },
  })
}
