import { z } from 'zod'
import { createTableSearchSchema } from './table-search'

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

const optionalIsoDateSchema = z
  .string()
  .optional()
  .default('')
  .transform((val) => (ISO_DATE_REGEX.test(val.trim()) ? val.trim() : ''))
  .catch('')

// Validasi satu baris presensi siswa pada form jurnal mengajar
export const attendanceEntrySchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid'),
  status: z.enum(['hadir', 'sakit', 'izin', 'alpa'], {
    error: 'Status presensi tidak valid',
  }),
  notes: z
    .string()
    .trim()
    .max(250, 'Keterangan maksimal 250 karakter')
    .optional()
    .default('')
    .transform((val) => val || null),
})

export type AttendanceEntryInput = z.infer<typeof attendanceEntrySchema>

// Skema simpan atomik jurnal mengajar + presensi seluruh siswa dalam satu transaksi
export const saveJournalWithAttendanceSchema = z.object({
  journalId: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null))
    .refine(
      (val) => val === null || z.string().uuid().safeParse(val).success,
      'ID jurnal tidak valid',
    ),
  subjectAssignmentId: z.string().uuid('Penugasan mengajar wajib dipilih'),
  date: z
    .string()
    .trim()
    .regex(ISO_DATE_REGEX, 'Tanggal pertemuan wajib diisi dengan format YYYY-MM-DD'),
  meetingNumber: z.coerce
    .number({ error: 'Nomor pertemuan wajib berupa angka' })
    .int('Nomor pertemuan harus berupa bilangan bulat')
    .min(1, 'Nomor pertemuan minimal 1')
    .max(300, 'Nomor pertemuan maksimal 300'),
  topic: z
    .string()
    .trim()
    .min(3, 'Materi yang diajarkan minimal 3 karakter')
    .max(2000, 'Materi maksimal 2000 karakter'),
  incidentNotes: z
    .string()
    .trim()
    .max(2000, 'Catatan kejadian maksimal 2000 karakter')
    .optional()
    .default('')
    .transform((val) => val || null),
  reflection: z
    .string()
    .trim()
    .max(2000, 'Refleksi pembelajaran maksimal 2000 karakter')
    .optional()
    .default('')
    .transform((val) => val || null),
  attendances: z.array(attendanceEntrySchema),
})

export type SaveJournalWithAttendancePayload = z.infer<typeof saveJournalWithAttendanceSchema>

// Parameter URL untuk halaman daftar jurnal mengajar (/jurnal-mengajar)
export const journalSearchSchema = createTableSearchSchema({
  sortBy: 'date',
  sortDir: 'desc',
  pageSize: 10,
}).extend({
  subjectAssignmentId: z.string().optional().default('all').catch('all'),
  classId: z.string().optional().default('all').catch('all'),
  teacherId: z.string().optional().default('all').catch('all'),
  dateFrom: optionalIsoDateSchema,
  dateTo: optionalIsoDateSchema,
})

export type JournalSearchParams = z.infer<typeof journalSearchSchema>

// Parameter URL untuk halaman catat/ubah jurnal mengajar (/jurnal-mengajar/catat)
export const journalFormSearchSchema = z.object({
  assignmentId: z.string().optional().default('').catch(''),
  date: optionalIsoDateSchema,
  journalId: z.string().optional().default('').catch(''),
  redirect: z.string().optional().default('').catch(''),
})

export type JournalFormSearchParams = z.infer<typeof journalFormSearchSchema>
