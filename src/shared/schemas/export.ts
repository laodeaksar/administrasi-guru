import { z } from 'zod'
import { gradePageSearchSchema } from './assessment'
import { attendanceRecapSearchSchema } from './attendance'
import { journalSearchSchema } from './journal'
import { supervisionSearchSchema } from './supervision'

// Format file ekspor yang didukung pada Tahap 7
export const exportFormatSchema = z.enum(['pdf', 'excel'], {
  error: 'Format ekspor harus berupa PDF atau Excel',
})

export type ExportFormat = z.infer<typeof exportFormatSchema>

// Parameter query ekspor Jurnal Mengajar (mengikuti filter yang sedang ditampilkan di layar)
export const journalExportQuerySchema = journalSearchSchema
  .omit({ page: true, pageSize: true })
  .extend({
    format: exportFormatSchema,
  })

export type JournalExportQueryParams = z.infer<typeof journalExportQuerySchema>

// Parameter query ekspor Rekap Presensi (mengikuti periode, bulan, dan filter aktif di layar)
export const attendanceExportQuerySchema = attendanceRecapSearchSchema
  .omit({ page: true, pageSize: true })
  .extend({
    format: exportFormatSchema,
  })

export type AttendanceExportQueryParams = z.infer<typeof attendanceExportQuerySchema>

// Parameter query ekspor Daftar Asesmen / Rekap Nilai (mengikuti tab dan filter aktif di layar)
export const gradeExportQuerySchema = gradePageSearchSchema
  .omit({ page: true, pageSize: true })
  .extend({
    format: exportFormatSchema,
  })

export type GradeExportQueryParams = z.infer<typeof gradeExportQuerySchema>

// Parameter query ekspor dokumen Kisi-Kisi (PDF / Excel)
export const blueprintExportQuerySchema = z.object({
  blueprintId: z.string().uuid('ID kisi-kisi tidak valid'),
  format: exportFormatSchema,
})

export type BlueprintExportQueryParams = z.infer<typeof blueprintExportQuerySchema>

// Parameter query ekspor Laporan Supervisi Digital (Kepala Sekolah & Admin baca-saja)
export const supervisionExportQuerySchema = supervisionSearchSchema
  .omit({ page: true, pageSize: true })
  .extend({
    format: exportFormatSchema,
  })

export type SupervisionExportQueryParams = z.infer<typeof supervisionExportQuerySchema>
