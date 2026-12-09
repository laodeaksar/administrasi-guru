import { useMutation } from '@tanstack/react-query'
import { ApiError, getDefaultErrorMessage, mapStatusToErrorCode } from '@/lib/api-error'
import type {
  AttendanceExportQueryParams,
  BlueprintExportQueryParams,
  ExportFormat,
  GradeExportQueryParams,
  JournalExportQueryParams,
  SupervisionExportQueryParams,
} from '@/shared/schemas/export'

export interface ExportDownloadResult {
  filename: string
  format: ExportFormat
}

// Mengekstrak nama file dari header Content-Disposition dengan fallback aman
function extractFilenameFromHeader(headerValue: string | null, fallbackName: string): string {
  if (!headerValue) return fallbackName
  const match = /filename="([^"]+)"/i.exec(headerValue)
  if (!match?.[1]) return fallbackName
  return match[1].replace(/[^a-zA-Z0-9._-]/g, '_')
}

// Mengunduh file biner dari endpoint /api/ekspor/* lalu menyimpannya di perangkat pengguna tanpa window.open
async function downloadExportFile(
  path: string,
  query: Record<string, string | number | boolean | null | undefined>,
  fallbackPrefix: string,
  format: ExportFormat,
): Promise<ExportDownloadResult> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value))
    }
  }

  const url = `${path}?${params.toString()}`
  let response: Response

  try {
    response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept:
          format === 'pdf'
            ? 'application/pdf, application/json'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json',
      },
    })
  } catch (networkError) {
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Tidak dapat terhubung ke server untuk mengunduh laporan.',
      details: networkError,
    })
  }

  if (!response.ok) {
    let errorMessage = getDefaultErrorMessage(response.status)
    const contentType = response.headers.get('content-type') ?? ''
    if (contentType.includes('application/json')) {
      try {
        const body = (await response.json()) as { message?: string; error?: string }
        if (body.message || body.error) {
          errorMessage = body.message || body.error || errorMessage
        }
      } catch {
        // Biarkan pesan default
      }
    }

    throw new ApiError({
      status: response.status,
      code: mapStatusToErrorCode(response.status),
      message: errorMessage,
    })
  }

  const blob = await response.blob()
  const ext = format === 'pdf' ? 'pdf' : 'xlsx'
  const fallbackName = `${fallbackPrefix}.${ext}`
  const filename = extractFilenameFromHeader(
    response.headers.get('content-disposition'),
    fallbackName,
  )

  const objectUrl = URL.createObjectURL(blob)
  try {
    const anchor = document.createElement('a')
    anchor.href = objectUrl
    anchor.download = filename
    anchor.rel = 'noopener'
    document.body.append(anchor)
    anchor.click()
    anchor.remove()
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl)
    }, 1000)
  }

  return { filename, format }
}

// Mutasi React Query untuk ekspor Jurnal Mengajar (PDF / Excel)
export function useExportJournalsMutation() {
  return useMutation({
    mutationFn: (params: JournalExportQueryParams) =>
      downloadExportFile('/api/ekspor/jurnal-mengajar', params, 'jurnal-mengajar', params.format),
  })
}

// Mutasi React Query untuk ekspor Rekap Presensi (PDF / Excel)
export function useExportAttendanceMutation() {
  return useMutation({
    mutationFn: (params: AttendanceExportQueryParams) =>
      downloadExportFile('/api/ekspor/presensi', params, 'rekap-presensi', params.format),
  })
}

// Mutasi React Query untuk ekspor Daftar Asesmen / Rekap Nilai (PDF / Excel)
export function useExportGradesMutation() {
  return useMutation({
    mutationFn: (params: GradeExportQueryParams) =>
      downloadExportFile('/api/ekspor/nilai', params, 'laporan-nilai', params.format),
  })
}

// Mutasi React Query untuk ekspor Kisi-Kisi Penilaian (PDF / Excel)
export function useExportBlueprintMutation() {
  return useMutation({
    mutationFn: (params: BlueprintExportQueryParams) =>
      downloadExportFile('/api/ekspor/kisi-kisi', params, 'kisi-kisi-penilaian', params.format),
  })
}

// Mutasi React Query untuk ekspor Laporan Supervisi Digital (PDF / Excel)
export function useExportSupervisionMutation() {
  return useMutation({
    mutationFn: (params: SupervisionExportQueryParams) =>
      downloadExportFile('/api/ekspor/supervisi', params, 'laporan-supervisi', params.format),
  })
}
