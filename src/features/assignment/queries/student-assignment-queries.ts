import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { apiRequest } from '@/lib/api-client'
import type {
  StudentAssignmentDraftPayload,
  StudentAssignmentSearchParams,
  StudentAssignmentSubmitPayload,
} from '@/shared/schemas/assignment'
import type {
  StudentAssignmentDraftResponse,
  StudentAssignmentListResponse,
  StudentAssignmentSubmitResponse,
  StudentAssignmentWorkspaceDto,
} from '@/shared/types/assignment'

// Kunci query tunggal untuk fitur Tugas Online Siswa (/tugas-saya)
export const studentAssignmentQueryKeys = {
  all: ['student-assignment'] as const,
  list: (params: StudentAssignmentSearchParams) => ['student-assignment', 'list', params] as const,
  workspace: (id: string) => ['student-assignment', 'workspace', id] as const,
}

function buildStudentAssignmentQueryString(
  params: Partial<StudentAssignmentSearchParams>,
): string {
  const qs = new URLSearchParams()
  if (params.search) qs.set('search', params.search)
  if (params.sortBy) qs.set('sortBy', params.sortBy)
  if (params.sortDir) qs.set('sortDir', params.sortDir)
  if (params.page) qs.set('page', String(params.page))
  if (params.pageSize) qs.set('pageSize', String(params.pageSize))
  if (params.status && params.status !== 'all') qs.set('status', params.status)
  if (params.subjectId && params.subjectId !== 'all') qs.set('subjectId', params.subjectId)
  const serialized = qs.toString()
  return serialized ? `?${serialized}` : ''
}

export function studentAssignmentsListQueryOptions(params: StudentAssignmentSearchParams) {
  return queryOptions({
    queryKey: studentAssignmentQueryKeys.list(params),
    queryFn: () =>
      apiRequest<StudentAssignmentListResponse>(
        `/api/tugas-saya${buildStudentAssignmentQueryString(params)}`,
      ),
  })
}

export function useStudentAssignmentsListQuery(params: StudentAssignmentSearchParams) {
  return useQuery({
    ...studentAssignmentsListQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function studentAssignmentWorkspaceQueryOptions(id: string) {
  return queryOptions({
    queryKey: studentAssignmentQueryKeys.workspace(id),
    queryFn: () => apiRequest<StudentAssignmentWorkspaceDto>(`/api/tugas-saya/${id}`),
  })
}

export function useStudentAssignmentWorkspaceQuery(id: string) {
  return useQuery(studentAssignmentWorkspaceQueryOptions(id))
}

export function useStartStudentAssignmentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<StudentAssignmentWorkspaceDto>(`/api/tugas-saya/${id}/mulai`, {
        method: 'POST',
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(studentAssignmentQueryKeys.workspace(data.id), data)
      void queryClient.invalidateQueries({ queryKey: studentAssignmentQueryKeys.all })
    },
  })
}

export function useSaveStudentAssignmentDraftMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: StudentAssignmentDraftPayload }) =>
      apiRequest<StudentAssignmentDraftResponse>(`/api/tugas-saya/${id}/draft`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['student-assignment', 'list'],
      })
    },
  })
}

export function useSubmitStudentAssignmentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: StudentAssignmentSubmitPayload }) =>
      apiRequest<StudentAssignmentSubmitResponse>(`/api/tugas-saya/${id}/kumpulkan`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studentAssignmentQueryKeys.all })
    },
  })
}
