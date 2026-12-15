import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type {
  GradePageSearchParams,
  HomeroomClassSearchParams,
  SaveAssessmentCategoriesPayload,
  SaveAssessmentPayload,
  SaveAssessmentScoresPayload,
} from '@/shared/schemas/assessment'
import type {
  AssessmentCategoriesResponse,
  AssessmentDetailResponse,
  GradeOverviewResponse,
  HomeroomClassResponse,
} from '@/shared/types/assessment'

// Kunci query terpusat untuk fitur Penilaian (Kategori, Asesmen, Nilai, Rekap) & Kelas Perwalian
export const assessmentQueryKeys = {
  all: ['assessments'] as const,
  categories: (assignmentId: string) =>
    [...assessmentQueryKeys.all, 'categories', assignmentId] as const,
  overview: (params: GradePageSearchParams) =>
    [...assessmentQueryKeys.all, 'overview', params] as const,
  detail: (id: string) => [...assessmentQueryKeys.all, 'detail', id] as const,
  homeroomAll: ['homeroom'] as const,
  homeroom: (params: HomeroomClassSearchParams) =>
    [...assessmentQueryKeys.homeroomAll, 'recap', params] as const,
}

export function assessmentCategoriesQueryOptions(assignmentId: string) {
  return queryOptions({
    queryKey: assessmentQueryKeys.categories(assignmentId),
    queryFn: () =>
      apiClient.get<AssessmentCategoriesResponse>('/api/pengaturan/kategori-penilaian', {
        query: {
          assignmentId: assignmentId || undefined,
        },
      }),
  })
}

export function useAssessmentCategoriesQuery(assignmentId: string) {
  return useQuery(assessmentCategoriesQueryOptions(assignmentId))
}

export function useSaveAssessmentCategoriesMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SaveAssessmentCategoriesPayload) =>
      apiClient.put<{ subjectAssignmentId: string; totalWeight: number; message: string }>(
        '/api/pengaturan/kategori-penilaian',
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.homeroomAll }),
      ])
    },
  })
}

export function gradesOverviewQueryOptions(params: GradePageSearchParams) {
  return queryOptions({
    queryKey: assessmentQueryKeys.overview(params),
    queryFn: () =>
      apiClient.get<GradeOverviewResponse>('/api/nilai', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          tab: params.tab,
          classId: params.classId,
          subjectAssignmentId: params.subjectAssignmentId,
          categoryId: params.categoryId,
        },
      }),
  })
}

export function useGradesOverviewQuery(params: GradePageSearchParams) {
  return useQuery({
    ...gradesOverviewQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function assessmentDetailQueryOptions(id: string) {
  return queryOptions({
    queryKey: assessmentQueryKeys.detail(id),
    queryFn: () => apiClient.get<AssessmentDetailResponse>(`/api/nilai/asesmen/${id}`),
  })
}

export function useAssessmentDetailQuery(id: string) {
  return useQuery(assessmentDetailQueryOptions(id))
}

export function useCreateAssessmentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SaveAssessmentPayload) =>
      apiClient.post<{ id: string; message: string }>('/api/nilai/asesmen', payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.homeroomAll }),
      ])
    },
  })
}

export function useUpdateAssessmentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SaveAssessmentPayload }) =>
      apiClient.put<{ id: string; message: string }>(`/api/nilai/asesmen/${id}`, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.homeroomAll }),
      ])
    },
  })
}

export function useDeleteAssessmentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/nilai/asesmen/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.homeroomAll }),
      ])
    },
  })
}

export function useSaveAssessmentScoresMutation(assessmentId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SaveAssessmentScoresPayload) =>
      apiClient.put<{ assessmentId: string; savedCount: number; message: string }>(
        `/api/nilai/asesmen/${assessmentId}/nilai-siswa`,
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: assessmentQueryKeys.homeroomAll }),
      ])
    },
  })
}

export function homeroomClassQueryOptions(params: HomeroomClassSearchParams) {
  return queryOptions({
    queryKey: assessmentQueryKeys.homeroom(params),
    queryFn: () =>
      apiClient.get<HomeroomClassResponse>('/api/kelas-perwalian', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          tab: params.tab,
          classId: params.classId || undefined,
          subjectAssignmentId: params.subjectAssignmentId,
          period: params.period,
          month: params.month || undefined,
        },
      }),
  })
}

export function useHomeroomClassQuery(params: HomeroomClassSearchParams) {
  return useQuery({
    ...homeroomClassQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}
