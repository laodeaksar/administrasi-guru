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
  AcademicYearFormValues,
  AcademicYearSearchParams,
  AttendanceSettingsFormValues,
  GradingSettingsFormValues,
  SchoolIdentityFormValues,
  UploadSettingsFormValues,
} from '@/shared/schemas/settings'
import type {
  AcademicYearDto,
  AcademicYearListResponse,
  SchoolSettingsDto,
} from '@/shared/types/settings'

// Kunci query terpusat untuk fitur pengaturan sekolah dan tahun ajaran
export const settingsQueryKeys = {
  all: ['settings'] as const,
  school: () => [...settingsQueryKeys.all, 'school'] as const,
  academicYears: (params: AcademicYearSearchParams) =>
    [...settingsQueryKeys.all, 'academic-years', params] as const,
}

export function schoolSettingsQueryOptions() {
  return queryOptions({
    queryKey: settingsQueryKeys.school(),
    queryFn: async (): Promise<SchoolSettingsDto> => {
      const response = await apiClient.get<{ settings: SchoolSettingsDto }>('/api/pengaturan/sekolah')
      return response.settings
    },
    staleTime: REFERENCE_QUERY_STALE_TIME_MS,
  })
}

export function useSchoolSettingsQuery() {
  return useQuery(schoolSettingsQueryOptions())
}

export function useUpdateSchoolIdentityMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SchoolIdentityFormValues) =>
      apiClient.put<{ settings: SchoolSettingsDto; message: string }>(
        '/api/pengaturan/sekolah',
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: settingsQueryKeys.school() }),
        queryClient.invalidateQueries({ queryKey: ['academic-calendar'] }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
        queryClient.invalidateQueries({ queryKey: ['teaching-documents'] }),
        queryClient.invalidateQueries({ queryKey: ['journals'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ])
    },
  })
}

export function useUpdateGradingSettingsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: GradingSettingsFormValues) =>
      apiClient.put<{ settings: SchoolSettingsDto; message: string }>(
        '/api/pengaturan/penilaian',
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: settingsQueryKeys.school() }),
        queryClient.invalidateQueries({ queryKey: ['assessments'] }),
        queryClient.invalidateQueries({ queryKey: ['homeroom'] }),
      ])
    },
  })
}

export function useUpdateAttendanceSettingsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: AttendanceSettingsFormValues) =>
      apiClient.put<{ settings: SchoolSettingsDto; message: string }>(
        '/api/pengaturan/presensi',
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: settingsQueryKeys.school() }),
        queryClient.invalidateQueries({ queryKey: ['attendance'] }),
      ])
    },
  })
}

export function useUpdateUploadSettingsMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: UploadSettingsFormValues) =>
      apiClient.put<{ settings: SchoolSettingsDto; message: string }>(
        '/api/pengaturan/unggah-file',
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: settingsQueryKeys.school() }),
        queryClient.invalidateQueries({ queryKey: ['materials'] }),
        queryClient.invalidateQueries({ queryKey: ['teaching-documents'] }),
      ])
    },
  })
}

export function academicYearsQueryOptions(params: AcademicYearSearchParams) {
  return queryOptions({
    queryKey: settingsQueryKeys.academicYears(params),
    queryFn: () =>
      apiClient.get<AcademicYearListResponse>('/api/pengaturan/tahun-ajaran', {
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

export function useAcademicYearsQuery(params: AcademicYearSearchParams) {
  return useQuery({
    ...academicYearsQueryOptions(params),
    placeholderData: keepPreviousData,
  })
}

export function useCreateAcademicYearMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: AcademicYearFormValues) =>
      apiClient.post<{ item: AcademicYearDto; message: string }>(
        '/api/pengaturan/tahun-ajaran',
        payload,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.all })
    },
  })
}

export function useUpdateAcademicYearMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AcademicYearFormValues }) =>
      apiClient.put<{ item: AcademicYearDto; message: string }>(
        `/api/pengaturan/tahun-ajaran/${id}`,
        payload,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.all })
    },
  })
}

export function useActivateAcademicYearMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.patch<{ item: AcademicYearDto; message: string }>(
        `/api/pengaturan/tahun-ajaran/${id}/aktifkan`,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.all })
    },
  })
}

export function useDeleteAcademicYearMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) =>
      apiClient.delete<{ id: string; message: string }>(`/api/pengaturan/tahun-ajaran/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.all })
    },
  })
}
