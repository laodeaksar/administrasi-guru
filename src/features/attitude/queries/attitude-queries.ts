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
  AttitudeNotePayload,
  AttitudeNoteSearchParams,
} from '@/shared/schemas/attitude'
import type {
  AttitudeNoteListResponse,
  AttitudeNoteOptionsResponse,
} from '@/shared/types/attitude'

// Kunci query terpusat untuk fitur Catatan Sikap & Konseling
export const attitudeQueryKeys = {
  all: ['attitude-notes'] as const,
  options: () => [...attitudeQueryKeys.all, 'options'] as const,
  list: (params: AttitudeNoteSearchParams) => [...attitudeQueryKeys.all, 'list', params] as const,
}

export function attitudeOptionsQueryOptions() {
  return queryOptions({
    queryKey: attitudeQueryKeys.options(),
    queryFn: () => apiClient.get<AttitudeNoteOptionsResponse>('/api/catatan-sikap/opsi'),
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useAttitudeOptionsQuery() {
  return useQuery(attitudeOptionsQueryOptions())
}

export function attitudeNotesQueryOptions(params: AttitudeNoteSearchParams) {
  return queryOptions({
    queryKey: attitudeQueryKeys.list(params),
    queryFn: () =>
      apiClient.get<AttitudeNoteListResponse>('/api/catatan-sikap', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          category: params.category,
          classId: params.classId,
          dateFrom: params.dateFrom,
          dateTo: params.dateTo,
        },
      }),
  })
}

export function useAttitudeNotesQuery(params: AttitudeNoteSearchParams) {
  return useQuery({
    ...attitudeNotesQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateAttitudeNoteMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: AttitudeNotePayload) =>
      apiClient.post<{ id: string; message: string }>('/api/catatan-sikap', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: attitudeQueryKeys.all })
    },
  })
}

export function useUpdateAttitudeNoteMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AttitudeNotePayload }) =>
      apiClient.put<{ id: string; message: string }>(`/api/catatan-sikap/${id}`, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: attitudeQueryKeys.all })
    },
  })
}

export function useDeleteAttitudeNoteMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/catatan-sikap/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: attitudeQueryKeys.all })
    },
  })
}
