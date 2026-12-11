import { useForm } from '@tanstack/react-form'
import {
  AlertCircle,
  AlertTriangle,
  BookOpenText,
  Calendar,
  CheckCheck,
  Clock,
  Info,
  MessageSquarePlus,
  MessageSquareText,
  Pencil,
  RefreshCw,
  Save,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { z } from 'zod'
import { NumberField, SubmitButton, TextareaField } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useJournalOptionsQuery,
  useJournalPreparationQuery,
  useSaveJournalWithAttendanceMutation,
} from '@/features/journal/queries/journal-queries'
import { type NavigateBackFn, useBackNavigation } from '@/hooks/use-back-navigation'
import { getErrorMessage } from '@/lib/api-error'
import {
  ATTENDANCE_STATUS_LABELS,
  ATTENDANCE_STATUS_OPTIONS,
  ATTENDANCE_STATUSES,
  type AttendanceStatus,
  DAY_OF_WEEK_LABELS,
  STUDENT_GENDER_LABELS,
} from '@/shared/constants/academic'
import { CALENDAR_EVENT_LABELS, getSchoolDaysRangeLabel } from '@/shared/constants/calendar'
import { TEACHING_DOCUMENT_STATUS_LABELS } from '@/shared/constants/teaching-document'
import type { JournalFormSearchParams } from '@/shared/schemas/journal'
import type { JournalPreparationResponse, StudentAttendanceRowDto } from '@/shared/types/journal'
import { formatIndonesianDate } from '../utils/date-format'
import {
  AttendanceNoteModal,
  type AttendanceNoteTarget,
  type NoteEligibleAttendanceStatus,
} from './attendance-note-modal'

export interface JournalFormViewProps {
  searchState: JournalFormSearchParams
  onSearchStateChange: (next: JournalFormSearchParams) => void
}

// Mendapatkan tanggal hari ini dalam format YYYY-MM-DD (zona waktu lokal perangkat)
function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Mengambil nomor hari ISO (1 = Senin .. 7 = Minggu) dari tanggal YYYY-MM-DD secara aman tanpa geser zona waktu
function getIsoWeekdayFromDateString(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return 1
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return utcDay === 0 ? 7 : utcDay
}

const journalTextFieldsSchema = z.object({
  meetingNumber: z.coerce
    .number({ error: 'Nomor pertemuan wajib berupa angka' })
    .int('Nomor pertemuan harus bilangan bulat')
    .min(1, 'Nomor pertemuan minimal 1')
    .max(300, 'Nomor pertemuan maksimal 300'),
  topic: z
    .string()
    .trim()
    .min(3, 'Materi yang diajarkan minimal 3 karakter')
    .max(2000, 'Materi maksimal 2000 karakter'),
  incidentNotes: z.string().trim().max(2000, 'Catatan kejadian maksimal 2000 karakter'),
  reflection: z.string().trim().max(2000, 'Refleksi pembelajaran maksimal 2000 karakter'),
})

const STATUS_BUTTON_ACTIVE_CLASSES: Record<AttendanceStatus, string> = {
  hadir: 'border-success bg-success text-success-content',
  sakit: 'border-warning bg-warning text-warning-content',
  izin: 'border-info bg-info text-info-content',
  alpa: 'border-error bg-error text-error-content',
}

// Halaman terpadu untuk mencatat atau mengubah Jurnal Mengajar + Presensi Siswa dalam satu simpan atomik
export function JournalFormView({ searchState, onSearchStateChange }: JournalFormViewProps) {
  const { goBack } = useBackNavigation({
    explicitReturnTo: searchState.redirect,
    fallbackTo: '/jurnal-mengajar',
  })
  const optionsQuery = useJournalOptionsQuery()

  const assignments = optionsQuery.data?.assignments ?? []
  const schedules = optionsQuery.data?.teacherSchedules ?? []
  const activeAcademicYear = optionsQuery.data?.activeAcademicYear ?? null

  // Jika guru hanya punya 1 penugasan dan belum memilih, otomatis pilih penugasan tersebut
  const selectedAssignmentId =
    searchState.assignmentId || (assignments.length === 1 ? assignments[0].id : '')
  const selectedDate = searchState.date || getTodayIsoDate()

  const preparationQuery = useJournalPreparationQuery(selectedAssignmentId, selectedDate)

  const handleBack = () => {
    void goBack()
  }

  const handleSelectAssignment = (assignmentId: string) => {
    onSearchStateChange({
      ...searchState,
      assignmentId,
      date: selectedDate,
      journalId: '',
    })
  }

  const handleSelectDate = (date: string) => {
    onSearchStateChange({
      ...searchState,
      assignmentId: selectedAssignmentId,
      date,
      journalId: '',
    })
  }

  const handleSelectScheduleSlot = (scheduleId: string) => {
    if (!scheduleId) return
    const slot = schedules.find((item) => item.scheduleId === scheduleId)
    if (!slot) return
    onSearchStateChange({
      ...searchState,
      assignmentId: slot.subjectAssignmentId,
      date: selectedDate,
      journalId: '',
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catat Jurnal & Presensi"
        description="Pilih jadwal atau kelas yang diajar dan tanggal pertemuan, lalu isi materi sekaligus presensi siswa."
        onBack={handleBack}
        actions={
          activeAcademicYear ? (
            <Badge variant="primary" size="md" icon={Calendar}>
              {activeAcademicYear.name} · Semester{' '}
              {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
            </Badge>
          ) : undefined
        }
      />

      {optionsQuery.isLoading ? (
        <LoadingState variant="form" rows={4} label="Memuat daftar penugasan dan jadwal Anda..." />
      ) : optionsQuery.isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat data penugasan"
          description={getErrorMessage(optionsQuery.error, 'Data penugasan mengajar belum dapat diambil.')}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={() => void optionsQuery.refetch()}
            >
              Coba Muat Ulang
            </Button>
          }
        />
      ) : !activeAcademicYear ? (
        <EmptyState
          icon={Calendar}
          title="Tahun ajaran aktif belum diatur"
          description="Admin sekolah belum mengaktifkan tahun ajaran. Hubungi Admin agar jurnal dapat dicatat."
        />
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={BookOpenText}
          title="Belum ada penugasan mengajar"
          description="Anda belum ditugaskan mengajar mata pelajaran di kelas mana pun pada tahun ajaran aktif. Hubungi Admin sekolah."
        />
      ) : (
        <div className="space-y-6">
          {/* Kartu pemilih jadwal, penugasan mengajar, dan tanggal pertemuan */}
          <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-base-content">
              1. Pilih Kelas, Mata Pelajaran, dan Tanggal
            </h2>
            <p className="mt-0.5 text-xs text-base-content/65">
              Jika jurnal pada penugasan dan tanggal tersebut sudah pernah diisi, form akan otomatis
              dibuka untuk diperbarui (tidak membuat data ganda).
            </p>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              {schedules.length > 0 ? (
                <div>
                  <label
                    htmlFor="journal-schedule-picker"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-base-content"
                  >
                    <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>Pilih Cepat dari Jadwal</span>
                  </label>
                  <select
                    id="journal-schedule-picker"
                    value=""
                    onChange={(event) => handleSelectScheduleSlot(event.target.value)}
                    className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
                  >
                    <option value="">— Pilih dari jadwal mengajar —</option>
                    {schedules.map((slot) => (
                      <option key={slot.scheduleId} value={slot.scheduleId}>
                        {slot.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className={schedules.length > 0 ? '' : 'md:col-span-2'}>
                <label
                  htmlFor="journal-assignment-select"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  <span>Penugasan Mengajar</span>
                  <span className="ml-1 text-error" aria-hidden="true">
                    *
                  </span>
                </label>
                <select
                  id="journal-assignment-select"
                  value={selectedAssignmentId}
                  onChange={(event) => handleSelectAssignment(event.target.value)}
                  className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
                >
                  <option value="">Pilih kelas &amp; mata pelajaran...</option>
                  {assignments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="journal-date-input"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  <span>Tanggal Pertemuan</span>
                  <span className="ml-1 text-error" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  id="journal-date-input"
                  type="date"
                  value={selectedDate}
                  onChange={(event) => handleSelectDate(event.target.value)}
                  className="input min-h-11 w-full border-base-300 bg-base-100 tabular-nums text-base-content sm:min-h-10"
                />
              </div>
            </div>
          </section>

          {/* Isi form jurnal + presensi siswa */}
          {!selectedAssignmentId ? (
            <EmptyState
              icon={BookOpenText}
              title="Pilih penugasan mengajar terlebih dahulu"
              description="Setelah Anda memilih jadwal atau penugasan mengajar dan tanggal, form jurnal beserta daftar siswa di kelas tersebut akan muncul di sini."
            />
          ) : preparationQuery.isLoading ? (
            <LoadingState
              variant="form"
              rows={6}
              label="Menyiapkan form jurnal dan daftar siswa di kelas..."
            />
          ) : preparationQuery.isError || !preparationQuery.data ? (
            <EmptyState
              icon={AlertCircle}
              title="Gagal menyiapkan form jurnal"
              description={getErrorMessage(
                preparationQuery.error,
                'Data kelas dan siswa belum dapat dimuat.',
              )}
              action={
                <Button
                  variant="outline"
                  size="sm"
                  icon={RefreshCw}
                  onClick={() => void preparationQuery.refetch()}
                >
                  Coba Lagi
                </Button>
              }
            />
          ) : (
            <JournalEntryFormContent
              key={`${preparationQuery.data.assignment.id}-${preparationQuery.data.date}-${preparationQuery.data.journalId ?? 'new'}`}
              preparation={preparationQuery.data}
              onBack={goBack}
            />
          )}
        </div>
      )}
    </div>
  )
}

function JournalEntryFormContent({
  preparation,
  onBack,
}: {
  preparation: JournalPreparationResponse
  onBack: NavigateBackFn
}) {
  const toast = useToast()
  const saveMutation = useSaveJournalWithAttendanceMutation()

  const [serverError, setServerError] = useState<string | null>(null)
  const [selectedTeachingDocumentId, setSelectedTeachingDocumentId] = useState<string>(
    preparation.teachingDocumentId ?? '',
  )
  const [attendances, setAttendances] = useState<StudentAttendanceRowDto[]>(() =>
    preparation.attendances.map((row) => ({ ...row })),
  )
  const [noteModalStudentId, setNoteModalStudentId] = useState<string | null>(null)

  const summary = useMemo(() => {
    let present = 0
    let sick = 0
    let excused = 0
    let absent = 0
    for (const row of attendances) {
      if (row.status === ATTENDANCE_STATUSES.PRESENT) present += 1
      else if (row.status === ATTENDANCE_STATUSES.SICK) sick += 1
      else if (row.status === ATTENDANCE_STATUSES.EXCUSED) excused += 1
      else if (row.status === ATTENDANCE_STATUSES.ABSENT) absent += 1
    }
    return { present, sick, excused, absent, total: attendances.length }
  }, [attendances])

  const isNoteEligibleStatus = (status: AttendanceStatus): status is NoteEligibleAttendanceStatus =>
    status === ATTENDANCE_STATUSES.SICK || status === ATTENDANCE_STATUSES.EXCUSED

  const noteModalTarget: AttendanceNoteTarget | null = useMemo(() => {
    if (!noteModalStudentId) return null
    const row = attendances.find((item) => item.studentId === noteModalStudentId)
    if (!row || !isNoteEligibleStatus(row.status)) return null
    return {
      studentId: row.studentId,
      studentName: row.studentName,
      nisn: row.nisn,
      status: row.status,
      notes: row.notes,
    }
  }, [attendances, noteModalStudentId])

  const updateStudentStatus = (studentId: string, status: AttendanceStatus) => {
    const eligibleForNote = isNoteEligibleStatus(status)
    setAttendances((prev) =>
      prev.map((row) =>
        row.studentId === studentId
          ? {
              ...row,
              status,
              // Bersihkan keterangan sakit/izin saat siswa beralih ke Hadir atau Alpa
              notes: eligibleForNote ? row.notes : '',
            }
          : row,
      ),
    )

    if (eligibleForNote) {
      setNoteModalStudentId(studentId)
    } else if (noteModalStudentId === studentId) {
      setNoteModalStudentId(null)
    }
  }

  const updateStudentNotes = (studentId: string, notes: string) => {
    setAttendances((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, notes } : row)),
    )
  }

  const markAllPresent = () => {
    setAttendances((prev) =>
      prev.map((row) => ({
        ...row,
        status: ATTENDANCE_STATUSES.PRESENT,
        notes: '',
      })),
    )
    setNoteModalStudentId(null)
  }

  const form = useForm({
    defaultValues: {
      meetingNumber: preparation.meetingNumber as number | '',
      topic: preparation.topic,
      incidentNotes: preparation.incidentNotes,
      reflection: preparation.reflection,
    },
    validators: {
      onSubmit: ({ value }) => {
        const parsed = journalTextFieldsSchema.safeParse(value)
        if (!parsed.success) {
          const fieldErrors: Record<string, string> = {}
          for (const issue of parsed.error.issues) {
            const key = String(issue.path[0] ?? '')
            if (key && !fieldErrors[key]) {
              fieldErrors[key] = issue.message
            }
          }
          return { fields: fieldErrors }
        }
        return undefined
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      try {
        const result = await saveMutation.mutateAsync({
          journalId: preparation.journalId,
          subjectAssignmentId: preparation.assignment.id,
          date: preparation.date,
          meetingNumber: Number(value.meetingNumber),
          topic: value.topic.trim(),
          incidentNotes: value.incidentNotes.trim() || null,
          reflection: value.reflection.trim() || null,
          teachingDocumentId: selectedTeachingDocumentId || null,
          attendances: attendances.map((row) => ({
            studentId: row.studentId,
            status: row.status,
            notes: row.notes.trim() || null,
          })),
        })
        toast.success(result.message, 'Tersimpan')
        await onBack({ replace: true })
      } catch (err) {
        const message = getErrorMessage(
          err,
          'Gagal menyimpan jurnal dan presensi. Data tidak berubah, silakan periksa kembali.',
        )
        setServerError(message)
        toast.error(message, 'Gagal Menyimpan')
      }
    },
  })

  return (
    <>
      <form
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
      className="space-y-6"
      noValidate
    >
      {/* Peringatan jika tanggal yang dipilih tercatat sebagai hari libur (tidak memblokir penyimpanan) */}
      {preparation.holidaysOnDate.length > 0 ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-field border border-warning/45 bg-warning/10 px-4 py-3 text-sm text-base-content"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Peringatan Hari Libur ({formatIndonesianDate(preparation.date)})
            </p>
            <p className="mt-0.5 text-xs text-base-content/85">
              Tanggal ini tercatat di Kalender Akademik sebagai{' '}
              <span className="font-medium">
                {preparation.holidaysOnDate
                  .map((h) => `${CALENDAR_EVENT_LABELS[h.type]} (${h.description})`)
                  .join(', ')}
              </span>
              . Anda tetap dapat mengisi dan menyimpan jurnal ini apabila pembelajaran atau kegiatan
              pengganti tetap dilaksanakan.
            </p>
          </div>
        </div>
      ) : null}

      {/* Peringatan jika tanggal yang dipilih berada di luar pola hari masuk sekolah (tidak memblokir penyimpanan) */}
      {(() => {
        const selectedWeekday = getIsoWeekdayFromDateString(preparation.date)
        if (selectedWeekday <= preparation.schoolDaysPerWeek) {
          return null
        }
        const dayLabel = DAY_OF_WEEK_LABELS[selectedWeekday] ?? 'Akhir Pekan'
        return (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-field border border-warning/45 bg-warning/10 px-4 py-3 text-sm text-base-content"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                Di Luar Pola Hari Masuk Sekolah ({dayLabel}, {formatIndonesianDate(preparation.date)}
                )
              </p>
              <p className="mt-0.5 text-xs text-base-content/85">
                Sekolah saat ini menggunakan pola{' '}
                <span className="font-medium">
                  {preparation.schoolDaysPerWeek} hari masuk (
                  {getSchoolDaysRangeLabel(preparation.schoolDaysPerWeek)})
                </span>
                . Anda tetap dapat mengisi dan menyimpan jurnal ini bila ada pembelajaran tambahan
                atau kegiatan pengganti.
              </p>
            </div>
          </div>
        )
      })()}

      {/* Info saat jurnal untuk penugasan + tanggal ini sudah tercatat sebelumnya */}
      {preparation.mode === 'edit' ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-field border border-info/30 bg-info/10 px-4 py-3 text-sm text-info"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              Jurnal tanggal {formatIndonesianDate(preparation.date)} sudah tercatat
            </p>
            <p className="mt-0.5 text-xs opacity-90">
              Form dibuka dalam mode ubah agar tidak membuat data ganda. Perubahan pada jurnal dan
              presensi akan memperbarui catatan yang ada secara bersamaan.
            </p>
          </div>
        </div>
      ) : null}

      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      {/* Bagian 2: Detail Jurnal Mengajar */}
      <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-base-300 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-base-content">2. Catatan Jurnal Mengajar</h2>
            <p className="mt-0.5 text-xs text-base-content/65">
              {preparation.assignment.className} · {preparation.assignment.subjectName} ·{' '}
              {formatIndonesianDate(preparation.date)}
            </p>
          </div>
          <Badge variant={preparation.mode === 'edit' ? 'info' : 'primary'} size="sm">
            {preparation.mode === 'edit' ? 'Mode Ubah' : 'Pertemuan Baru'}
          </Badge>
        </div>

        <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
          {(hasSubmitted) => (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <form.Field name="meetingNumber">
                    {(field) => (
                      <NumberField
                        field={field}
                        label="Pertemuan ke-"
                        min={1}
                        max={300}
                        step={1}
                        required
                        helperText="Nomor urut pertemuan pada semester aktif."
                        showErrorAlways={hasSubmitted}
                      />
                    )}
                  </form.Field>
                </div>

                <div>
                  <label
                    htmlFor="journal-modul-ajar-select"
                    className="mb-1.5 block text-sm font-medium text-base-content"
                  >
                    Modul Ajar Terkait (Opsional)
                  </label>
                  <select
                    id="journal-modul-ajar-select"
                    value={selectedTeachingDocumentId}
                    onChange={(event) => setSelectedTeachingDocumentId(event.target.value)}
                    disabled={saveMutation.isPending}
                    className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
                  >
                    <option value="">— Tidak ditautkan ke Modul Ajar —</option>
                    {preparation.availableModules.map((mod) => (
                      <option key={mod.id} value={mod.id}>
                        {mod.title} ({TEACHING_DOCUMENT_STATUS_LABELS[mod.status]}
                        {mod.phase ? ` · ${mod.phase}` : ''})
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-base-content/65">
                    {preparation.availableModules.length > 0
                      ? 'Boleh dikosongkan. Hanya menampilkan Modul Ajar milik kelas dan mapel ini.'
                      : 'Belum ada Modul Ajar untuk penugasan ini. Isian ini boleh dibiarkan kosong.'}
                  </p>
                </div>
              </div>

              <form.Field name="topic">
                {(field) => (
                  <TextareaField
                    field={field}
                    label="Materi yang Diajarkan"
                    placeholder="Tuliskan pokok bahasan atau tujuan pembelajaran yang disampaikan pada pertemuan ini..."
                    rows={3}
                    maxLength={2000}
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <form.Field name="incidentNotes">
                  {(field) => (
                    <TextareaField
                      field={field}
                      label="Catatan Kejadian (Opsional)"
                      placeholder="Contoh: Kegiatan praktikum berjalan lancar, beberapa siswa perlu bimbingan tambahan..."
                      rows={3}
                      maxLength={2000}
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>

                <form.Field name="reflection">
                  {(field) => (
                    <TextareaField
                      field={field}
                      label="Refleksi Pembelajaran (Opsional)"
                      placeholder="Contoh: Perlu contoh soal tambahan pada pertemuan berikutnya..."
                      rows={3}
                      maxLength={2000}
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>
              </div>
            </div>
          )}
        </form.Subscribe>
      </section>

      {/* Bagian 3: Presensi Siswa (menempel pada jurnal yang sama) */}
      <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
        <div className="mb-4 flex flex-col gap-3 border-b border-base-300 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-base-content">
              <Users className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>3. Presensi Siswa ({summary.total} siswa)</span>
            </h2>
            <p className="mt-0.5 text-xs text-base-content/65">
              Presensi tersimpan bersamaan dengan jurnal mengajar secara utuh.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 tabular-nums">
              <Badge variant="success" size="sm">
                H: {summary.present}
              </Badge>
              <Badge variant="warning" size="sm">
                S: {summary.sick}
              </Badge>
              <Badge variant="info" size="sm">
                I: {summary.excused}
              </Badge>
              <Badge variant="error" size="sm">
                A: {summary.absent}
              </Badge>
            </div>

            {attendances.length > 0 ? (
              <Button variant="outline" size="xs" icon={CheckCheck} onClick={markAllPresent}>
                Semua Hadir
              </Button>
            ) : null}
          </div>
        </div>

        {attendances.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Belum ada siswa aktif di kelas ini"
            description="Admin belum menempatkan siswa ke kelas ini pada tahun ajaran aktif. Anda tetap dapat menyimpan catatan jurnal, atau minta Admin menambahkan anggota kelas terlebih dahulu."
          />
        ) : (
          <div className="divide-y divide-base-300">
            {attendances.map((student, index) => {
              const canHaveNote = isNoteEligibleStatus(student.status)
              const trimmedNote = student.notes.trim()

              return (
                <div
                  key={student.studentId}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-medium text-base-content/50 tabular-nums">
                        {index + 1}.
                      </span>
                      <p className="truncate font-medium text-base-content">
                        {student.studentName}
                      </p>
                    </div>
                    <p className="pl-5 text-xs text-base-content/60 tabular-nums">
                      NISN {student.nisn} · {STUDENT_GENDER_LABELS[student.gender]}
                    </p>

                    {canHaveNote ? (
                      <div className="mt-1.5 pl-5">
                        {trimmedNote ? (
                          <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-field border border-base-300 bg-base-200/45 px-2.5 py-1 text-xs text-base-content/85">
                            <MessageSquareText
                              className="h-3.5 w-3.5 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            <span className="break-words">{trimmedNote}</span>
                            <Button
                              variant="ghost"
                              size="xs"
                              icon={Pencil}
                              onClick={() => setNoteModalStudentId(student.studentId)}
                              className="ml-0.5 text-primary"
                            >
                              Ubah
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={MessageSquarePlus}
                            onClick={() => setNoteModalStudentId(student.studentId)}
                            className="text-base-content/70 hover:text-primary"
                          >
                            Tambah Keterangan
                          </Button>
                        )}
                      </div>
                    ) : null}
                  </div>

                  {/* Tombol pilihan status presensi ramah sentuh di HP maupun desktop */}
                  <div
                    role="radiogroup"
                    aria-label={`Status presensi ${student.studentName}`}
                    className="grid shrink-0 grid-cols-4 gap-1.5"
                  >
                    {ATTENDANCE_STATUS_OPTIONS.map((opt) => {
                      const isSelected = student.status === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => updateStudentStatus(student.studentId, opt.value)}
                          className={`min-h-10 cursor-pointer rounded-field border px-2.5 text-xs font-semibold transition-colors sm:min-h-9 sm:px-3 ${
                            isSelected
                              ? STATUS_BUTTON_ACTIVE_CLASSES[opt.value]
                              : 'border-base-300 bg-base-100 text-base-content/75 hover:bg-base-200'
                          }`}
                        >
                          {ATTENDANCE_STATUS_LABELS[opt.value]}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Tombol aksi simpan & batal */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="outline"
          onClick={() => void onBack()}
          disabled={saveMutation.isPending}
        >
          Batal
        </Button>

        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <SubmitButton
              isSubmitting={isSubmitting || saveMutation.isPending}
              loadingLabel="Menyimpan jurnal & presensi..."
              icon={Save}
            >
              {preparation.mode === 'edit'
                ? 'Simpan Perubahan Jurnal & Presensi'
                : 'Simpan Jurnal & Presensi'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>

      <AttendanceNoteModal
        target={noteModalTarget}
        onSave={updateStudentNotes}
        onClose={() => setNoteModalStudentId(null)}
      />
    </>
  )
}
