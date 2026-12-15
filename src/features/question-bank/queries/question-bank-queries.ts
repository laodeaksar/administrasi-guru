import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiRequest } from '@/lib/api-client'
import { REFERENCE_QUERY_STALE_TIME_MS } from '@/lib/route-loader'
import type {
  QuestionBankSearchParams,
  QuestionBlueprintPayload,
  QuestionItemPayload,
} from '@/shared/schemas/question-bank'
import type {
  QuestionBankOptionsResponse,
  QuestionBlueprintDetailDto,
  QuestionBlueprintListResponse,
  QuestionItemDto,
  QuestionItemListResponse,
} from '@/shared/types/question-bank'

// Kunci query tunggal untuk fitur Bank Soal & Kisi-Kisi
export const questionBankQueryKeys = {
  all: ['question-bank'] as const,
  options: () => ['question-bank', 'options'] as const,
  questions: (params: QuestionBankSearchParams) =>
    ['question-bank', 'questions', params] as const,
  assignmentQuestions: (subjectAssignmentId: string) =>
    ['question-bank', 'questions', 'assignment', subjectAssignmentId] as const,
  questionDetail: (id: string) => ['question-bank', 'question-detail', id] as const,
  blueprints: (params: QuestionBankSearchParams) =>
    ['question-bank', 'blueprints', params] as const,
  blueprintDetail: (id: string) => ['question-bank', 'blueprint-detail', id] as const,
}

function buildQuestionBankQueryString(params: Partial<QuestionBankSearchParams>): string {
  const qs = new URLSearchParams()
  if (params.search) qs.set('search', params.search)
  if (params.sortBy) qs.set('sortBy', params.sortBy)
  if (params.sortDir) qs.set('sortDir', params.sortDir)
  if (params.page) qs.set('page', String(params.page))
  if (params.pageSize) qs.set('pageSize', String(params.pageSize))
  if (params.subjectId && params.subjectId !== 'all') qs.set('subjectId', params.subjectId)
  if (params.subjectAssignmentId && params.subjectAssignmentId !== 'all') {
    qs.set('subjectAssignmentId', params.subjectAssignmentId)
  }
  if (params.difficulty && params.difficulty !== 'all') qs.set('difficulty', params.difficulty)
  if (params.questionType && params.questionType !== 'all') {
    qs.set('questionType', params.questionType)
  }
  if (params.learningObjective) qs.set('learningObjective', params.learningObjective)
  if (params.teacherId && params.teacherId !== 'all') qs.set('teacherId', params.teacherId)
  const serialized = qs.toString()
  return serialized ? `?${serialized}` : ''
}

export function questionBankOptionsQueryOptions() {
  return queryOptions({
    queryKey: questionBankQueryKeys.options(),
    queryFn: () => apiRequest<QuestionBankOptionsResponse>('/api/bank-soal/opsi'),
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useQuestionBankOptionsQuery() {
  return useQuery(questionBankOptionsQueryOptions())
}

export function questionItemsQueryOptions(params: QuestionBankSearchParams) {
  return queryOptions({
    queryKey: questionBankQueryKeys.questions(params),
    queryFn: () =>
      apiRequest<QuestionItemListResponse>(
        `/api/bank-soal${buildQuestionBankQueryString(params)}`,
      ),
  })
}

export function useQuestionItemsQuery(params: QuestionBankSearchParams, enabled = true) {
  return useQuery({
    ...questionItemsQueryOptions(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

// Mengambil seluruh butir soal pada satu penugasan mengajar (untuk pemilih soal di penyusun Kisi-Kisi)
export function useAssignmentQuestionsQuery(subjectAssignmentId: string, enabled = true) {
  return useQuery({
    queryKey: questionBankQueryKeys.assignmentQuestions(subjectAssignmentId),
    queryFn: () =>
      apiRequest<QuestionItemListResponse>(
        `/api/bank-soal${buildQuestionBankQueryString({
          subjectAssignmentId,
          page: 1,
          pageSize: 100,
          sortBy: 'updatedAt',
          sortDir: 'desc',
        })}`,
      ),
    enabled: enabled && Boolean(subjectAssignmentId),
  })
}

export function questionBlueprintsQueryOptions(params: QuestionBankSearchParams) {
  return queryOptions({
    queryKey: questionBankQueryKeys.blueprints(params),
    queryFn: () =>
      apiRequest<QuestionBlueprintListResponse>(
        `/api/bank-soal/kisi-kisi${buildQuestionBankQueryString(params)}`,
      ),
  })
}

export function useQuestionBlueprintsQuery(params: QuestionBankSearchParams, enabled = true) {
  return useQuery({
    ...questionBlueprintsQueryOptions(params),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useQuestionBlueprintDetailQuery(id: string | null) {
  return useQuery({
    queryKey: questionBankQueryKeys.blueprintDetail(id ?? ''),
    queryFn: () => apiRequest<QuestionBlueprintDetailDto>(`/api/bank-soal/kisi-kisi/${id}`),
    enabled: Boolean(id),
  })
}

export function useCreateQuestionItemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: QuestionItemPayload) =>
      apiRequest<QuestionItemDto>('/api/bank-soal', {
        method: 'POST',
        body: payload,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all })
    },
  })
}

export function useUpdateQuestionItemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: QuestionItemPayload }) =>
      apiRequest<QuestionItemDto>(`/api/bank-soal/${id}`, {
        method: 'PUT',
        body: payload,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all })
    },
  })
}

export function useDeleteQuestionItemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ id: string; message: string }>(`/api/bank-soal/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all })
    },
  })
}

export function useCreateBlueprintMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: QuestionBlueprintPayload) =>
      apiRequest<QuestionBlueprintDetailDto>('/api/bank-soal/kisi-kisi', {
        method: 'POST',
        body: payload,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all })
    },
  })
}

export function useUpdateBlueprintMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: QuestionBlueprintPayload }) =>
      apiRequest<QuestionBlueprintDetailDto>(`/api/bank-soal/kisi-kisi/${id}`, {
        method: 'PUT',
        body: payload,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all })
    },
  })
}

export function useDeleteBlueprintMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ id: string; message: string }>(`/api/bank-soal/kisi-kisi/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: questionBankQueryKeys.all })
    },
  })
}
