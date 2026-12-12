import { z } from 'zod'
import { CALENDAR_EVENT_TYPES } from '@/shared/constants/calendar'
import { getCurrentYearMonth } from '../utils/date-time'
import { optionalIsoMonthSchema, requiredIsoDateSchema } from './common'
import { createTableSearchSchema } from './table-search'

export const getCurrentCalendarYearMonth = getCurrentYearMonth

export const calendarEventTypeSchema = z.enum(
  [
    CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY,
    CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY,
    CALENDAR_EVENT_TYPES.NON_LEARNING_ACTIVITY,
  ],
  {
    error: 'Jenis agenda kalender wajib dipilih',
  },
)

export const calendarEventTypeFilterSchema = z
  .enum([
    'all',
    CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY,
    CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY,
    CALENDAR_EVENT_TYPES.NON_LEARNING_ACTIVITY,
  ])
  .optional()
  .default('all')
  .catch('all')

// Skema tambah & ubah entri kalender akademik (dipakai di layar dan server)
export const academicCalendarPayloadSchema = z
  .object({
    academicYearId: z.string().uuid('Tahun ajaran wajib dipilih'),
    startDate: requiredIsoDateSchema('Tanggal mulai wajib diisi dengan format YYYY-MM-DD'),
    endDate: requiredIsoDateSchema('Tanggal selesai wajib diisi dengan format YYYY-MM-DD'),
    type: calendarEventTypeSchema,
    description: z
      .string()
      .trim()
      .min(3, 'Keterangan minimal 3 karakter')
      .max(500, 'Keterangan maksimal 500 karakter'),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'Tanggal selesai harus sama dengan atau setelah tanggal mulai',
    path: ['endDate'],
  })

export type AcademicCalendarPayload = z.infer<typeof academicCalendarPayloadSchema>

// Parameter URL untuk halaman kelola Kalender Akademik Admin (/pengaturan/kalender-akademik)
export const adminCalendarSearchSchema = createTableSearchSchema({
  sortBy: 'startDate',
  sortDir: 'asc',
  pageSize: 10,
}).extend({
  academicYearId: z.string().optional().default('active').catch('active'),
  type: calendarEventTypeFilterSchema,
})

export type AdminCalendarSearchParams = z.infer<typeof adminCalendarSearchSchema>

// Parameter URL untuk halaman baca-saja Kalender Akademik semua peran (/kalender-akademik)
export const calendarViewSearchSchema = z.object({
  academicYearId: z.string().optional().default('active').catch('active'),
  type: calendarEventTypeFilterSchema,
  month: optionalIsoMonthSchema,
})

export type CalendarViewSearchParams = z.infer<typeof calendarViewSearchSchema>
