import { z } from 'zod'
import { createTableSearchSchema } from './table-search'

const TIME_HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/

// Skema validasi formulir jadwal mengajar (hari, jam mulai, jam selesai per penugasan mengajar)
export const teachingScheduleSchema = z
  .object({
    subjectAssignmentId: z.string().uuid('Penugasan mengajar wajib dipilih'),
    dayOfWeek: z.coerce
      .number({ error: 'Hari wajib dipilih' })
      .int('Hari tidak valid')
      .min(1, 'Hari wajib dipilih')
      .max(7, 'Hari tidak valid'),
    startTime: z
      .string()
      .trim()
      .regex(TIME_HH_MM_REGEX, 'Jam mulai wajib berformat HH:MM (contoh: 07:30)'),
    endTime: z
      .string()
      .trim()
      .regex(TIME_HH_MM_REGEX, 'Jam selesai wajib berformat HH:MM (contoh: 09:00)'),
  })
  .superRefine((data, ctx) => {
    if (data.endTime <= data.startTime) {
      ctx.addIssue({
        code: 'custom',
        path: ['endTime'],
        message: 'Jam selesai harus lebih besar dari jam mulai',
      })
    }
  })

export type TeachingScheduleFormValues = z.infer<typeof teachingScheduleSchema>

// Parameter URL untuk halaman jadwal mengajar (day = 0 berarti Semua Hari, 1..7 = Senin..Minggu)
export const teachingScheduleSearchSchema = createTableSearchSchema({
  sortBy: 'dayOfWeek',
  sortDir: 'asc',
  pageSize: 20,
}).extend({
  day: z.coerce.number().int().min(0).max(7).optional().default(0).catch(0),
  classId: z.string().optional().default('all').catch('all'),
  teacherId: z.string().optional().default('all').catch('all'),
})

export type TeachingScheduleSearchParams = z.infer<typeof teachingScheduleSearchSchema>
