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
  ClassFormValues,
  ClassSearchParams,
  StudentFormValues,
  StudentSearchParams,
  SubjectAssignmentFormValues,
  SubjectAssignmentSearchParams,
  SubjectFormValues,
  SubjectSearchParams,
} from '@/shared/schemas/master-data'
import type {
  ClassDto,
  ClassListResponse,
  MasterDataOptionsResponse,
  StudentDto,
  StudentListResponse,
  SubjectAssignmentDto,
  SubjectAssignmentListResponse,
  SubjectDto,
  SubjectListResponse,
} from '@/shared/types/master-data'
import type { GeneratedUserPasswordResult } from '@/shared/types/user-management'

// Kunci query terpusat untuk fitur Data Dasar (termasuk seluruh parameter pencarian & filter URL)
export const masterDataQueryKeys = {
  all: ['master-data'] as const,
  options: () => [...masterDataQueryKeys.all, 'options'] as const,
  classes: (params: ClassSearchParams) => [...masterDataQueryKeys.all, 'classes', params] as const,
  students: (params: StudentSearchParams) =>
    [...masterDataQueryKeys.all, 'students', params] as const,
  subjects: (params: SubjectSearchParams) =>
    [...masterDataQueryKeys.all, 'subjects', params] as const,
  assignments: (params: SubjectAssignmentSearchParams) =>
    [...masterDataQueryKeys.all, 'assignments', params] as const,
}

// Opsi referensi bersama (tahun ajaran, guru, kelas aktif, mata pelajaran)
export function masterDataOptionsQueryOptions() {
  return queryOptions({
    queryKey: masterDataQueryKeys.options(),
    queryFn: () => apiClient.get<MasterDataOptionsResponse>('/api/data-dasar/opsi'),
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useMasterDataOptionsQuery() {
  return useQuery(masterDataOptionsQueryOptions())
}

// ============================================================================
// KELAS
// ============================================================================

export function classesQueryOptions(params: ClassSearchParams) {
  return queryOptions({
    queryKey: masterDataQueryKeys.classes(params),
    queryFn: () =>
      apiClient.get<ClassListResponse>('/api/data-dasar/kelas', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          academicYearId: params.academicYearId,
        },
      }),
  })
}

export function useClassesQuery(params: ClassSearchParams) {
  return useQuery({
    ...classesQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateClassMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: ClassFormValues) =>
      apiClient.post<{ item: ClassDto; message: string }>('/api/data-dasar/kelas', payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
      ])
    },
  })
}

export function useUpdateClassMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ClassFormValues }) =>
      apiClient.put<{ item: ClassDto; message: string }>(`/api/data-dasar/kelas/${id}`, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
      ])
    },
  })
}

export function useDeleteClassMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/data-dasar/kelas/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
      ])
    },
  })
}

// ============================================================================
// SISWA & AKUN SISWA
// ============================================================================

export function studentsQueryOptions(params: StudentSearchParams) {
  return queryOptions({
    queryKey: masterDataQueryKeys.students(params),
    queryFn: () =>
      apiClient.get<StudentListResponse>('/api/data-dasar/siswa', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          classId: params.classId,
          status: params.status,
          accountStatus: params.accountStatus,
        },
      }),
  })
}

export function useStudentsQuery(params: StudentSearchParams) {
  return useQuery({
    ...studentsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateStudentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: StudentFormValues) =>
      apiClient.post<{ item: StudentDto; message: string }>('/api/data-dasar/siswa', payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all })
    },
  })
}

export function useUpdateStudentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: StudentFormValues }) =>
      apiClient.put<{ item: StudentDto; message: string }>(`/api/data-dasar/siswa/${id}`, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['user-management'] }),
      ])
    },
  })
}

export function useDeleteStudentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/data-dasar/siswa/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['user-management'] }),
      ])
    },
  })
}

export function useCreateStudentAccountMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (studentId: string) =>
      apiClient.post<GeneratedUserPasswordResult>(`/api/data-dasar/siswa/${studentId}/buat-akun`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['user-management'] }),
      ])
    },
  })
}

export function useRegenerateStudentPasswordMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (studentId: string) =>
      apiClient.post<GeneratedUserPasswordResult>(
        `/api/data-dasar/siswa/${studentId}/generate-ulang-kata-sandi`,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['user-management'] }),
      ])
    },
  })
}

// ============================================================================
// MATA PELAJARAN
// ============================================================================

export function subjectsQueryOptions(params: SubjectSearchParams) {
  return queryOptions({
    queryKey: masterDataQueryKeys.subjects(params),
    queryFn: () =>
      apiClient.get<SubjectListResponse>('/api/data-dasar/mata-pelajaran', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
        },
      }),
  })
}

export function useSubjectsQuery(params: SubjectSearchParams) {
  return useQuery({
    ...subjectsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateSubjectMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SubjectFormValues) =>
      apiClient.post<{ item: SubjectDto; message: string }>(
        '/api/data-dasar/mata-pelajaran',
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
      ])
    },
  })
}

export function useUpdateSubjectMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SubjectFormValues }) =>
      apiClient.put<{ item: SubjectDto; message: string }>(
        `/api/data-dasar/mata-pelajaran/${id}`,
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
      ])
    },
  })
}

export function useDeleteSubjectMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/data-dasar/mata-pelajaran/${id}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
      ])
    },
  })
}

// ============================================================================
// PENUGASAN MENGAJAR
// ============================================================================

export function subjectAssignmentsQueryOptions(params: SubjectAssignmentSearchParams) {
  return queryOptions({
    queryKey: masterDataQueryKeys.assignments(params),
    queryFn: () =>
      apiClient.get<SubjectAssignmentListResponse>('/api/data-dasar/penugasan-mengajar', {
        query: {
          search: params.search,
          sortBy: params.sortBy,
          sortDir: params.sortDir,
          page: params.page,
          pageSize: params.pageSize,
          classId: params.classId,
          teacherId: params.teacherId,
          subjectId: params.subjectId,
        },
      }),
  })
}

export function useSubjectAssignmentsQuery(params: SubjectAssignmentSearchParams) {
  return useQuery({
    ...subjectAssignmentsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateSubjectAssignmentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SubjectAssignmentFormValues) =>
      apiClient.post<{ item: SubjectAssignmentDto; message: string }>(
        '/api/data-dasar/penugasan-mengajar',
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
      ])
    },
  })
}

export function useUpdateSubjectAssignmentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SubjectAssignmentFormValues }) =>
      apiClient.put<{ item: SubjectAssignmentDto; message: string }>(
        `/api/data-dasar/penugasan-mengajar/${id}`,
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
      ])
    },
  })
}

export function useDeleteSubjectAssignmentMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(
        `/api/data-dasar/penugasan-mengajar/${id}`,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: masterDataQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
      ])
    },
  })
}
