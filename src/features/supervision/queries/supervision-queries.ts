import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiRequest } from '@/lib/api-client'
import type { TeachingDocumentStatus } from '@/shared/constants/teaching-document'
import type {
  SupervisionReviewPayload,
  SupervisionSearchParams,
} from '@/shared/schemas/supervision'
import type { SupervisionOverviewResponse } from '@/shared/types/supervision'
import type { TeachingDocumentDetailDto } from '@/shared/types/teaching-document'

// Kunci query tunggal untuk fitur Supervisi Digital (/supervisi)
export const supervisionKeys = {
  all: ['supervision'] as const,
  overview: (search: SupervisionSearchParams) => [...supervisionKeys.all, 'overview', search] as const,
  documentDetail: (documentId: string) =>
    [...supervisionKeys.all, 'document-detail', documentId] as const,
}

export function supervisionOverviewQueryOptions(search: SupervisionSearchParams) {
  return queryOptions({
    queryKey: supervisionKeys.overview(search),
    queryFn: () =>
      apiRequest<SupervisionOverviewResponse>('/api/supervisi', {
        query: {
          tab: search.tab,
          period: search.period,
          month: search.month || undefined,
          completenessStatus: search.completenessStatus,
          documentStatus: search.documentStatus,
          documentType: search.documentType,
          teacherId: search.teacherId,
          search: search.search || undefined,
          sortBy: search.sortBy,
          sortDir: search.sortDir,
          page: search.page,
          pageSize: search.pageSize,
        },
      }),
  })
}

export function useSupervisionOverviewQuery(search: SupervisionSearchParams) {
  return useQuery({
    ...supervisionOverviewQueryOptions(search),
    placeholderData: keepPreviousData,
  })
}

export function supervisionDocumentDetailQueryOptions(documentId: string) {
  return queryOptions({
    queryKey: supervisionKeys.documentDetail(documentId),
    queryFn: () => apiRequest<TeachingDocumentDetailDto>(`/api/supervisi/dokumen/${documentId}`),
  })
}

export function useSupervisionDocumentDetailQuery(documentId: string | null) {
  return useQuery({
    ...supervisionDocumentDetailQueryOptions(documentId ?? ''),
    enabled: Boolean(documentId),
  })
}

// Mutasi review perangkat ajar oleh Kepala Sekolah (setujui / kembalikan ke draft beserta catatan supervisi)
export function useSupervisionReviewMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      documentId,
      payload,
    }: {
      documentId: string
      payload: SupervisionReviewPayload
    }) =>
      apiRequest<{ id: string; status: TeachingDocumentStatus; message: string }>(
        `/api/supervisi/dokumen/${documentId}/review`,
        {
          method: 'POST',
          body: payload,
        },
      ),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: supervisionKeys.all })
      void queryClient.invalidateQueries({
        queryKey: supervisionKeys.documentDetail(variables.documentId),
      })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      void queryClient.invalidateQueries({ queryKey: ['teaching-documents'] })
    },
  })
}
