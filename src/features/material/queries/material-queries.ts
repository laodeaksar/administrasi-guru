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
  TeachingMaterialLinkPayload,
  TeachingMaterialMetadataPayload,
  TeachingMaterialSearchParams,
} from '@/shared/schemas/material'
import type {
  MaterialOptionsResponse,
  TeachingMaterialListResponse,
} from '@/shared/types/material'

// Kunci query terpusat untuk fitur Bank Materi Ajar
export const materialQueryKeys = {
  all: ['teaching-materials'] as const,
  options: () => [...materialQueryKeys.all, 'options'] as const,
  list: (params: TeachingMaterialSearchParams) =>
    [...materialQueryKeys.all, 'list', params] as const,
}

function buildMaterialFormData(
  metadata: TeachingMaterialMetadataPayload,
  file: File | null,
): FormData {
  const formData = new FormData()
  formData.set('subjectId', metadata.subjectId)
  formData.set('title', metadata.title)
  formData.set('type', metadata.type)
  formData.set('description', metadata.description ?? '')
  if (file) {
    formData.set('file', file)
  }
  return formData
}

export function materialOptionsQueryOptions() {
  return queryOptions({
    queryKey: materialQueryKeys.options(),
    queryFn: () => apiClient.get<MaterialOptionsResponse>('/api/bank-materi/opsi'),
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useMaterialOptionsQuery() {
  return useQuery(materialOptionsQueryOptions())
}

export function teachingMaterialsQueryOptions(params: TeachingMaterialSearchParams) {
  return queryOptions({
    queryKey: materialQueryKeys.list(params),
    queryFn: () =>
      apiClient.get<TeachingMaterialListResponse>('/api/bank-materi', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          type: params.type,
          subjectId: params.subjectId,
          ownerFilter: params.ownerFilter,
        },
      }),
  })
}

export function useTeachingMaterialsQuery(params: TeachingMaterialSearchParams) {
  return useQuery({
    ...teachingMaterialsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateMaterialLinkMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: TeachingMaterialLinkPayload) =>
      apiClient.post<{ id: string; message: string }>('/api/bank-materi', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: materialQueryKeys.all })
    },
  })
}

export function useCreateMaterialFileMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      metadata,
      file,
    }: {
      metadata: TeachingMaterialMetadataPayload
      file: File
    }) =>
      apiClient.post<{ id: string; message: string }>(
        '/api/bank-materi',
        buildMaterialFormData(metadata, file),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: materialQueryKeys.all })
    },
  })
}

export function useUpdateMaterialLinkMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TeachingMaterialLinkPayload }) =>
      apiClient.put<{ id: string; message: string }>(`/api/bank-materi/${id}`, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: materialQueryKeys.all })
    },
  })
}

export function useUpdateMaterialFileMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      metadata,
      file,
    }: {
      id: string
      metadata: TeachingMaterialMetadataPayload
      file: File | null
    }) =>
      apiClient.put<{ id: string; message: string }>(
        `/api/bank-materi/${id}`,
        buildMaterialFormData(metadata, file),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: materialQueryKeys.all })
    },
  })
}

export function useDeleteMaterialMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/bank-materi/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: materialQueryKeys.all })
    },
  })
}
