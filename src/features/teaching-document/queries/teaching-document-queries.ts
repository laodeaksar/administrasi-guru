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
  ReviewTeachingDocumentPayload,
  TeachingDocumentPayload,
  TeachingDocumentSearchParams,
} from '@/shared/schemas/teaching-document'
import type { TeachingDocumentStatus } from '@/shared/constants/teaching-document'
import type {
  TeachingDocumentDetailDto,
  TeachingDocumentListResponse,
  TeachingDocumentOptionsResponse,
} from '@/shared/types/teaching-document'

// Kunci query terpusat untuk fitur Perangkat Ajar (CP/ATP & Modul Ajar)
export const teachingDocumentQueryKeys = {
  all: ['teaching-documents'] as const,
  options: () => [...teachingDocumentQueryKeys.all, 'options'] as const,
  list: (params: TeachingDocumentSearchParams) =>
    [...teachingDocumentQueryKeys.all, 'list', params] as const,
  detail: (id: string) => [...teachingDocumentQueryKeys.all, 'detail', id] as const,
}

function buildDocumentRequestBody(
  payload: TeachingDocumentPayload,
  file?: File | null,
): TeachingDocumentPayload | FormData {
  if (!file) {
    return payload
  }
  const formData = new FormData()
  formData.set('payload', JSON.stringify(payload))
  formData.set('file', file)
  return formData
}

export function teachingDocumentOptionsQueryOptions() {
  return queryOptions({
    queryKey: teachingDocumentQueryKeys.options(),
    queryFn: () => apiClient.get<TeachingDocumentOptionsResponse>('/api/perangkat-ajar/opsi'),
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useTeachingDocumentOptionsQuery() {
  return useQuery(teachingDocumentOptionsQueryOptions())
}

export function teachingDocumentsQueryOptions(params: TeachingDocumentSearchParams) {
  return queryOptions({
    queryKey: teachingDocumentQueryKeys.list(params),
    queryFn: () =>
      apiClient.get<TeachingDocumentListResponse>('/api/perangkat-ajar', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          type: params.type,
          status: params.status,
          subjectAssignmentId: params.subjectAssignmentId,
          teacherId: params.teacherId,
        },
      }),
  })
}

export function useTeachingDocumentsQuery(params: TeachingDocumentSearchParams) {
  return useQuery({
    ...teachingDocumentsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function teachingDocumentDetailQueryOptions(documentId: string) {
  return queryOptions({
    queryKey: teachingDocumentQueryKeys.detail(documentId),
    queryFn: () => apiClient.get<TeachingDocumentDetailDto>(`/api/perangkat-ajar/${documentId}`),
  })
}

export function useTeachingDocumentDetailQuery(documentId: string | null) {
  return useQuery({
    queryKey: teachingDocumentQueryKeys.detail(documentId ?? 'none'),
    queryFn: () => apiClient.get<TeachingDocumentDetailDto>(`/api/perangkat-ajar/${documentId}`),
    enabled: Boolean(documentId),
  })
}

export function useCreateTeachingDocumentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ payload, file }: { payload: TeachingDocumentPayload; file?: File | null }) =>
      apiClient.post<{ id: string; message: string }>(
        '/api/perangkat-ajar',
        buildDocumentRequestBody(payload, file),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: teachingDocumentQueryKeys.all })
    },
  })
}

export function useUpdateTeachingDocumentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      payload,
      file,
    }: {
      id: string
      payload: TeachingDocumentPayload
      file?: File | null
    }) =>
      apiClient.put<{ id: string; message: string }>(
        `/api/perangkat-ajar/${id}`,
        buildDocumentRequestBody(payload, file),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: teachingDocumentQueryKeys.all })
    },
  })
}

export function useDeleteTeachingDocumentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/perangkat-ajar/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: teachingDocumentQueryKeys.all })
    },
  })
}

export function useSubmitTeachingDocumentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.post<{ id: string; status: TeachingDocumentStatus; message: string }>(
        `/api/perangkat-ajar/${id}/ajukan`,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: teachingDocumentQueryKeys.all })
    },
  })
}

export function useRecallTeachingDocumentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.post<{ id: string; status: TeachingDocumentStatus; message: string }>(
        `/api/perangkat-ajar/${id}/tarik-draft`,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: teachingDocumentQueryKeys.all })
    },
  })
}

export function useReviewTeachingDocumentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ReviewTeachingDocumentPayload }) =>
      apiClient.post<{ id: string; status: TeachingDocumentStatus; message: string }>(
        `/api/perangkat-ajar/${id}/review`,
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: teachingDocumentQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ])
    },
  })
}
