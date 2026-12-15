import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '@/lib/api-client'
import { REFERENCE_QUERY_STALE_TIME_MS } from '@/lib/route-loader'
import type {
  ConfigureAnalysisItemsPayload,
  ImportBlueprintAnalysisPayload,
  SaveItemScoresPayload,
} from '@/shared/schemas/item-analysis'
import type {
  AssessmentItemAnalysisResponse,
  ItemAnalysisOptionsResponse,
  OnlineAssignmentItemAnalysisResponse,
} from '@/shared/types/item-analysis'

// Kunci query tunggal untuk fitur Analisis Butir Soal, Remedial, & Pengayaan
export const itemAnalysisQueryKeys = {
  all: ['item-analysis'] as const,
  options: () => ['item-analysis', 'options'] as const,
  detail: (assessmentId: string) => ['item-analysis', 'detail', assessmentId] as const,
  onlineAssignmentDetail: (onlineAssignmentId: string) =>
    ['item-analysis', 'online-assignment', onlineAssignmentId] as const,
}

export function itemAnalysisOptionsQueryOptions() {
  return queryOptions({
    queryKey: itemAnalysisQueryKeys.options(),
    queryFn: () => apiRequest<ItemAnalysisOptionsResponse>('/api/analisis-soal/opsi'),
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useItemAnalysisOptionsQuery() {
  return useQuery(itemAnalysisOptionsQueryOptions())
}

export function assessmentItemAnalysisQueryOptions(assessmentId: string) {
  return queryOptions({
    queryKey: itemAnalysisQueryKeys.detail(assessmentId),
    queryFn: () =>
      apiRequest<AssessmentItemAnalysisResponse>(`/api/analisis-soal/${assessmentId}`),
  })
}

export function useAssessmentItemAnalysisQuery(assessmentId: string) {
  return useQuery({
    ...assessmentItemAnalysisQueryOptions(assessmentId),
    enabled: Boolean(assessmentId),
  })
}

export function onlineAssignmentItemAnalysisQueryOptions(onlineAssignmentId: string) {
  return queryOptions({
    queryKey: itemAnalysisQueryKeys.onlineAssignmentDetail(onlineAssignmentId),
    queryFn: () =>
      apiRequest<OnlineAssignmentItemAnalysisResponse>(
        `/api/analisis-soal/tugas/${onlineAssignmentId}`,
      ),
  })
}

export function useOnlineAssignmentItemAnalysisQuery(onlineAssignmentId: string) {
  return useQuery({
    ...onlineAssignmentItemAnalysisQueryOptions(onlineAssignmentId),
    enabled: Boolean(onlineAssignmentId),
  })
}

export function useConfigureAnalysisItemsMutation(assessmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: ConfigureAnalysisItemsPayload) =>
      apiRequest<AssessmentItemAnalysisResponse>(`/api/analisis-soal/${assessmentId}/butir`, {
        method: 'PUT',
        body: payload,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(itemAnalysisQueryKeys.detail(assessmentId), updated)
      void queryClient.invalidateQueries({ queryKey: itemAnalysisQueryKeys.options() })
    },
  })
}

export function useImportBlueprintAnalysisMutation(assessmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: ImportBlueprintAnalysisPayload) =>
      apiRequest<AssessmentItemAnalysisResponse>(
        `/api/analisis-soal/${assessmentId}/impor-kisi-kisi`,
        {
          method: 'POST',
          body: payload,
        },
      ),
    onSuccess: (updated) => {
      queryClient.setQueryData(itemAnalysisQueryKeys.detail(assessmentId), updated)
      void queryClient.invalidateQueries({ queryKey: itemAnalysisQueryKeys.options() })
    },
  })
}

export function useSaveItemScoresMutation(assessmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SaveItemScoresPayload) =>
      apiRequest<AssessmentItemAnalysisResponse>(`/api/analisis-soal/${assessmentId}/skor`, {
        method: 'PUT',
        body: payload,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(itemAnalysisQueryKeys.detail(assessmentId), updated)
      void queryClient.invalidateQueries({ queryKey: itemAnalysisQueryKeys.options() })
    },
  })
}

export function useResetAnalysisItemsMutation(assessmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiRequest<{ assessmentId: string; message: string }>(
        `/api/analisis-soal/${assessmentId}/butir`,
        {
          method: 'DELETE',
        },
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: itemAnalysisQueryKeys.all })
    },
  })
}
