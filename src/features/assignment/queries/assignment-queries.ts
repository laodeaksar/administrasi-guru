import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiClient, apiRequest } from '@/lib/api-client'
import { REFERENCE_QUERY_STALE_TIME_MS } from '@/lib/route-loader'
import type {
  AssignmentSubmissionsSearchParams,
  GradeAttemptPayload,
  OnlineAssignmentPayload,
  OnlineAssignmentSearchParams,
  SyncAssessmentScoresPayload,
} from '@/shared/schemas/assignment'
import type {
  AssignmentAttemptDetailDto,
  AssignmentBankQuestionListResponse,
  AssignmentSubmissionsResponse,
  OnlineAssignmentDetailDto,
  OnlineAssignmentListResponse,
  OnlineAssignmentOptionsResponse,
  SyncAssessmentScoresResponse,
} from '@/shared/types/assignment'

// Kunci query tunggal untuk fitur Tugas Online (Tahap 4 — Tahap A & C)
export const assignmentQueryKeys = {
  all: ['assignment'] as const,
  options: () => ['assignment', 'options'] as const,
  list: (params: OnlineAssignmentSearchParams) => ['assignment', 'list', params] as const,
  detail: (id: string) => ['assignment', 'detail', id] as const,
  bankQuestions: (subjectAssignmentId: string, search: string) =>
    ['assignment', 'bank-questions', subjectAssignmentId, search] as const,
  submissions: (assignmentId: string, params: AssignmentSubmissionsSearchParams) =>
    ['assignment', 'submissions', assignmentId, params] as const,
  submissionsBase: (assignmentId: string) => ['assignment', 'submissions', assignmentId] as const,
  attemptDetail: (assignmentId: string, attemptId: string) =>
    ['assignment', 'attempt-detail', assignmentId, attemptId] as const,
}

function buildAssignmentQueryString(params: Partial<OnlineAssignmentSearchParams>): string {
  const qs = new URLSearchParams()
  if (params.search) qs.set('search', params.search)
  if (params.sortBy) qs.set('sortBy', params.sortBy)
  if (params.sortDir) qs.set('sortDir', params.sortDir)
  if (params.page) qs.set('page', String(params.page))
  if (params.pageSize) qs.set('pageSize', String(params.pageSize))
  if (params.status && params.status !== 'all') qs.set('status', params.status)
  if (params.classId && params.classId !== 'all') qs.set('classId', params.classId)
  if (params.subjectAssignmentId && params.subjectAssignmentId !== 'all') {
    qs.set('subjectAssignmentId', params.subjectAssignmentId)
  }
  if (params.teacherId && params.teacherId !== 'all') qs.set('teacherId', params.teacherId)
  const serialized = qs.toString()
  return serialized ? `?${serialized}` : ''
}

function buildSubmissionsQueryString(
  params: Partial<AssignmentSubmissionsSearchParams>,
): string {
  const qs = new URLSearchParams()
  if (params.search) qs.set('search', params.search)
  if (params.sortBy) qs.set('sortBy', params.sortBy)
  if (params.sortDir) qs.set('sortDir', params.sortDir)
  if (params.page) qs.set('page', String(params.page))
  if (params.pageSize) qs.set('pageSize', String(params.pageSize))
  if (params.status && params.status !== 'all') qs.set('status', params.status)
  const serialized = qs.toString()
  return serialized ? `?${serialized}` : ''
}

export function assignmentOptionsQueryOptions() {
  return queryOptions({
    queryKey: assignmentQueryKeys.options(),
    queryFn: () => apiRequest<OnlineAssignmentOptionsResponse>('/api/tugas/opsi'),
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useAssignmentOptionsQuery() {
  return useQuery(assignmentOptionsQueryOptions())
}

export function assignmentsListQueryOptions(params: OnlineAssignmentSearchParams) {
  return queryOptions({
    queryKey: assignmentQueryKeys.list(params),
    queryFn: () =>
      apiRequest<OnlineAssignmentListResponse>(`/api/tugas${buildAssignmentQueryString(params)}`),
  })
}

export function useAssignmentsListQuery(params: OnlineAssignmentSearchParams) {
  return useQuery({
    ...assignmentsListQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function assignmentDetailQueryOptions(id: string) {
  return queryOptions({
    queryKey: assignmentQueryKeys.detail(id),
    queryFn: () => apiRequest<OnlineAssignmentDetailDto>(`/api/tugas/${id}`),
  })
}

export function useAssignmentDetailQuery(id: string | null) {
  return useQuery({
    queryKey: assignmentQueryKeys.detail(id ?? ''),
    queryFn: () => apiRequest<OnlineAssignmentDetailDto>(`/api/tugas/${id}`),
    enabled: Boolean(id),
  })
}

// Mengambil daftar butir soal Bank Soal milik guru untuk disalin ke dalam tugas (tanpa impor lintas fitur)
export function useAssignmentBankQuestionsQuery(
  subjectAssignmentId: string | null,
  search: string,
  enabled: boolean,
) {
  const trimmedSearch = search.trim()
  return useQuery({
    queryKey: assignmentQueryKeys.bankQuestions(subjectAssignmentId ?? '', trimmedSearch),
    queryFn: () => {
      const qs = new URLSearchParams()
      if (subjectAssignmentId) qs.set('subjectAssignmentId', subjectAssignmentId)
      if (trimmedSearch) qs.set('search', trimmedSearch)
      return apiRequest<AssignmentBankQuestionListResponse>(
        `/api/tugas/butir-soal?${qs.toString()}`,
      )
    },
    enabled: enabled && Boolean(subjectAssignmentId),
  })
}

// Query daftar pengerjaan siswa & status nilai per tugas (Tahap C)
export function assignmentSubmissionsQueryOptions(
  assignmentId: string,
  params: AssignmentSubmissionsSearchParams,
) {
  return queryOptions({
    queryKey: assignmentQueryKeys.submissions(assignmentId, params),
    queryFn: () =>
      apiRequest<AssignmentSubmissionsResponse>(
        `/api/tugas/${assignmentId}/pengerjaan${buildSubmissionsQueryString(params)}`,
      ),
  })
}

export function useAssignmentSubmissionsQuery(
  assignmentId: string,
  params: AssignmentSubmissionsSearchParams,
) {
  return useQuery({
    ...assignmentSubmissionsQueryOptions(assignmentId, params),
    placeholderData: keepPreviousData,
  })
}

// Query rincian jawaban satu siswa untuk dikoreksi atau ditinjau
export function useAttemptDetailQuery(assignmentId: string, attemptId: string | null) {
  return useQuery({
    queryKey: assignmentQueryKeys.attemptDetail(assignmentId, attemptId ?? ''),
    queryFn: () =>
      apiRequest<AssignmentAttemptDetailDto>(`/api/tugas/${assignmentId}/pengerjaan/${attemptId}`),
    enabled: Boolean(assignmentId) && Boolean(attemptId),
  })
}

export function useCreateAssignmentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: OnlineAssignmentPayload) =>
      apiClient.post<OnlineAssignmentDetailDto>('/api/tugas', payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all })
    },
  })
}

export function useUpdateAssignmentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: OnlineAssignmentPayload }) =>
      apiClient.put<OnlineAssignmentDetailDto>(`/api/tugas/${id}`, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all })
    },
  })
}

export function usePublishAssignmentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.post<OnlineAssignmentDetailDto>(`/api/tugas/${id}/terbitkan`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all })
    },
  })
}

export function useUnpublishAssignmentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiClient.post<OnlineAssignmentDetailDto>(`/api/tugas/${id}/tarik-draft`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all })
    },
  })
}

export function useDeleteAssignmentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiClient.delete<{ id: string }>(`/api/tugas/${id}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all })
    },
  })
}

// Mutation simpan nilai manual uraian & catatan guru pada satu pengerjaan siswa
export function useSaveAttemptGradesMutation(assignmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ attemptId, payload }: { attemptId: string; payload: GradeAttemptPayload }) =>
      apiClient.put<AssignmentAttemptDetailDto>(
        `/api/tugas/${assignmentId}/pengerjaan/${attemptId}/nilai`,
        payload,
      ),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: assignmentQueryKeys.submissionsBase(assignmentId),
      })
      void queryClient.invalidateQueries({
        queryKey: assignmentQueryKeys.attemptDetail(assignmentId, variables.attemptId),
      })
      void queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all })
    },
  })
}

// Mutation kirim nilai tugas ke asesmen terhubung (nilai_siswa.nilai_awal)
export function useSyncAssessmentScoresMutation(assignmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SyncAssessmentScoresPayload) =>
      apiClient.post<SyncAssessmentScoresResponse>(`/api/tugas/${assignmentId}/kirim-nilai`, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: assignmentQueryKeys.submissionsBase(assignmentId),
      })
      // Segarkan juga cache fitur Nilai agar rekap nilai langsung mutakhir
      void queryClient.invalidateQueries({ queryKey: ['assessment'] })
    },
  })
}

// Mutation terbitkan hasil penilaian (nilai & kunci jawaban tampil ke siswa)
export function usePublishAssignmentResultsMutation(assignmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiClient.post<OnlineAssignmentDetailDto>(`/api/tugas/${assignmentId}/terbitkan-hasil`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all })
    },
  })
}

// Mutation sembunyikan kembali hasil penilaian dari siswa
export function useUnpublishAssignmentResultsMutation(assignmentId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiClient.post<OnlineAssignmentDetailDto>(`/api/tugas/${assignmentId}/tarik-hasil`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: assignmentQueryKeys.all })
    },
  })
}
