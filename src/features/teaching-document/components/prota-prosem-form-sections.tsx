import {
  Calendar,
  CalendarCheck2,
  Clock,
  Info,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  extractFieldError,
  FieldError,
  TextareaField,
} from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { getSchoolDaysRangeLabel } from '@/shared/constants/calendar'
import {
  CURRICULUM_PHASE_OPTIONS,
  PROTA_SEMESTER_OPTIONS,
} from '@/shared/constants/teaching-document'
import type {
  TeachingDocumentAssignmentOptionDto,
  TeachingDocumentCalendarContextDto,
  TeachingDocumentSemesterCalendarDto,
} from '@/shared/types/teaching-document'
import {
  type TeachingDocumentFormApi,
  toSafeNumber,
} from './teaching-document-form-helpers'

function formatDecimalId(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',')
}

// Panel acuan otomatis dari Kalender Akademik & Jadwal Mengajar (dihitung di server, bukan diketik manual)
function CalendarAndScheduleHelperBanner({
  mode,
  calendarContext,
  selectedAssignment,
  selectedSemester,
  jpPerWeek,
  meetingsPerWeek,
  plannedTotalJp,
  plannedTotalMeetings,
  onApplyScheduleHint,
  disabled,
}: {
  mode: 'prota' | 'prosem'
  calendarContext: TeachingDocumentCalendarContextDto
  selectedAssignment: TeachingDocumentAssignmentOptionDto | null
  selectedSemester?: 'ganjil' | 'genap'
  jpPerWeek: number
  meetingsPerWeek: number
  plannedTotalJp: number
  plannedTotalMeetings?: number
  onApplyScheduleHint: () => void
  disabled: boolean
}) {
  const scheduleHint = selectedAssignment?.scheduleHint ?? null
  const semesterCalendars = calendarContext.schoolYearSemesters
  const targetSemesterCalendar: TeachingDocumentSemesterCalendarDto | null =
    mode === 'prosem'
      ? (semesterCalendars.find((s) => s.semester === selectedSemester) ??
        calendarContext.activeSemester)
      : calendarContext.activeSemester

  // Estimasi total minggu efektif setahun (untuk Prota) dari seluruh semester yang tersedia di kalender
  const semestersWithDates = semesterCalendars.filter(
    (s) => s.hasDateRange && s.effectiveWeeks !== null,
  )
  const annualEffectiveDays =
    semestersWithDates.length > 0
      ? semestersWithDates.reduce((sum, s) => sum + (s.effectiveDays ?? 0), 0)
      : null
  const annualEffectiveWeeks =
    semestersWithDates.length > 0
      ? Math.round(
          semestersWithDates.reduce((sum, s) => sum + (s.effectiveWeeks ?? 0), 0) * 10,
        ) / 10
      : null
  const annualEstimatedJp =
    annualEffectiveWeeks !== null && jpPerWeek > 0
      ? Math.round(annualEffectiveWeeks * jpPerWeek)
      : null

  const semesterEstimatedJp =
    targetSemesterCalendar?.effectiveWeeks !== null &&
    targetSemesterCalendar?.effectiveWeeks !== undefined &&
    jpPerWeek > 0
      ? Math.round(targetSemesterCalendar.effectiveWeeks * jpPerWeek)
      : null

  const semesterEstimatedMeetings =
    mode === 'prosem' &&
    targetSemesterCalendar?.academicYearId === calendarContext.activeSemester?.academicYearId &&
    scheduleHint?.effectiveMeetingsInActiveSemester !== null &&
    scheduleHint?.effectiveMeetingsInActiveSemester !== undefined
      ? scheduleHint.effectiveMeetingsInActiveSemester
      : targetSemesterCalendar?.effectiveWeeks !== null &&
          targetSemesterCalendar?.effectiveWeeks !== undefined &&
          meetingsPerWeek > 0
        ? Math.round(targetSemesterCalendar.effectiveWeeks * meetingsPerWeek)
        : null

  return (
    <div className="space-y-3 rounded-field border border-info/35 bg-info/10 p-4 text-sm text-base-content">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-base-content">
              Acuan Otomatis dari Kalender Akademik (Dihitung Server)
            </p>
            <p className="mt-0.5 text-xs text-base-content/75">
              Hari efektif dihitung otomatis dari rentang Tahun Ajaran (
              {calendarContext.schoolDaysPerWeek} hari sekolah{' '}
              {getSchoolDaysRangeLabel(calendarContext.schoolDaysPerWeek)}) dikurangi hari libur
              nasional &amp; libur sekolah.
            </p>
          </div>
        </div>
        <Badge variant="info" size="xs">
          1 JP ≈ {calendarContext.defaultJpDurationMinutes} menit
          {calendarContext.educationLevel ? ` (${calendarContext.educationLevel})` : ''}
        </Badge>
      </div>

      {/* Ringkasan hari efektif per semester */}
      {mode === 'prota' ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {semesterCalendars.map((sem) => (
            <div
              key={sem.academicYearId}
              className="rounded-field border border-base-300 bg-base-100 p-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-base-content">
                  Semester {sem.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
                </span>
                <Badge variant={sem.hasDateRange ? 'primary' : 'neutral'} size="xs">
                  {sem.hasDateRange ? `${sem.effectiveDays ?? 0} hari efektif` : 'Belum ada tanggal'}
                </Badge>
              </div>
              {sem.hasDateRange ? (
                <p className="mt-1.5 text-base-content/75 tabular-nums">
                  ±{formatDecimalId(sem.effectiveWeeks)} minggu efektif · Libur:{' '}
                  {sem.holidayDaysCount} hr · Est.{' '}
                  <strong className="text-base-content">
                    {Math.round((sem.effectiveWeeks ?? 0) * Math.max(1, jpPerWeek))} JP
                  </strong>
                </p>
              ) : (
                <p className="mt-1.5 text-base-content/65">
                  Admin belum mengisi tanggal mulai &amp; selesai semester di Pengaturan Tahun Ajaran.
                </p>
              )}
            </div>
          ))}

          <div className="rounded-field border border-base-300 bg-base-100 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-base-content">Total Acuan Tahun Ajaran</span>
              {annualEstimatedJp !== null ? (
                <Badge
                  variant={plannedTotalJp > annualEstimatedJp ? 'warning' : 'success'}
                  size="xs"
                >
                  {plannedTotalJp} / {annualEstimatedJp} JP
                </Badge>
              ) : null}
            </div>
            {annualEffectiveDays !== null ? (
              <p className="mt-1.5 text-base-content/75 tabular-nums">
                <strong className="text-base-content">{annualEffectiveDays} hari efektif</strong> (
                ±{formatDecimalId(annualEffectiveWeeks)} minggu) · Terencana:{' '}
                <strong className="text-base-content">{plannedTotalJp} JP</strong>
              </p>
            ) : (
              <p className="mt-1.5 text-base-content/65">
                Belum ada rentang tanggal tahun ajaran untuk menghitung kapasitas tahunan.
              </p>
            )}
          </div>
        </div>
      ) : targetSemesterCalendar ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-field border border-base-300 bg-base-100 p-2.5 text-xs">
              <p className="text-base-content/65">Hari Efektif</p>
              <p className="mt-0.5 text-base font-bold text-base-content tabular-nums">
                {targetSemesterCalendar.hasDateRange
                  ? `${targetSemesterCalendar.effectiveDays ?? 0} hari`
                  : 'Belum diatur'}
              </p>
              {targetSemesterCalendar.hasDateRange ? (
                <p className="text-[11px] text-base-content/60 tabular-nums">
                  Libur: {targetSemesterCalendar.holidayDaysCount} hr
                </p>
              ) : null}
            </div>

            <div className="rounded-field border border-base-300 bg-base-100 p-2.5 text-xs">
              <p className="text-base-content/65">Minggu Efektif</p>
              <p className="mt-0.5 text-base font-bold text-base-content tabular-nums">
                {targetSemesterCalendar.hasDateRange
                  ? `±${formatDecimalId(targetSemesterCalendar.effectiveWeeks)} mgg`
                  : '—'}
              </p>
              <p className="text-[11px] text-base-content/60">
                Basis {calendarContext.schoolDaysPerWeek} hari/minggu
              </p>
            </div>

            <div className="rounded-field border border-base-300 bg-base-100 p-2.5 text-xs">
              <p className="text-base-content/65">Kapasitas JP</p>
              <p className="mt-0.5 text-base font-bold text-base-content tabular-nums">
                {semesterEstimatedJp !== null ? `${semesterEstimatedJp} JP` : '—'}
              </p>
              <p
                className={`text-[11px] tabular-nums ${
                  semesterEstimatedJp !== null && plannedTotalJp > semesterEstimatedJp
                    ? 'font-medium text-error'
                    : 'text-base-content/65'
                }`}
              >
                Terencana: {plannedTotalJp} JP
              </p>
            </div>

            <div className="rounded-field border border-base-300 bg-base-100 p-2.5 text-xs">
              <p className="text-base-content/65">Est. Pertemuan</p>
              <p className="mt-0.5 text-base font-bold text-base-content tabular-nums">
                {semesterEstimatedMeetings !== null ? `${semesterEstimatedMeetings} kali` : '—'}
              </p>
              <p
                className={`text-[11px] tabular-nums ${
                  semesterEstimatedMeetings !== null &&
                  (plannedTotalMeetings ?? 0) > semesterEstimatedMeetings
                    ? 'font-medium text-error'
                    : 'text-base-content/65'
                }`}
              >
                Rencana: {plannedTotalMeetings ?? 0} kali
              </p>
            </div>
          </div>

          {!targetSemesterCalendar.hasDateRange ? (
            <p className="text-xs text-base-content/75">
              Rentang tanggal mulai &amp; selesai untuk{' '}
              <strong>{targetSemesterCalendar.label}</strong> belum diisi oleh Admin di{' '}
              <strong>Pengaturan → Tahun Ajaran</strong>, sehingga rincian bulan belum dapat
              ditampilkan otomatis.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-base-content/75">
          Data semester pada Kalender Akademik belum tersedia untuk tahun ajaran ini.
        </p>
      )}

      {/* Bantuan otomatis dari Jadwal Mengajar */}
      {selectedAssignment ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-base-300 bg-base-100 px-3 py-2.5 text-xs">
          <div className="flex items-start gap-2">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            {scheduleHint?.hasSchedule ? (
              <div className="space-y-0.5">
                <p className="font-medium text-base-content">
                  Bantuan Jadwal Mengajar ({selectedAssignment.className} ·{' '}
                  {selectedAssignment.subjectName}):{' '}
                  <span className="text-primary">
                    {scheduleHint.suggestedJpPerWeek} JP/minggu · {scheduleHint.meetingsPerWeek}{' '}
                    pertemuan/minggu
                  </span>
                </p>
                <p className="text-base-content/65">
                  Hari: {scheduleHint.dayLabels.join(', ')} ({scheduleHint.totalWeeklyMinutes}{' '}
                  menit/minggu)
                  {scheduleHint.effectiveMeetingsInActiveSemester !== null
                    ? ` · ${scheduleHint.effectiveMeetingsInActiveSemester} pertemuan efektif pada semester aktif (sudah dikurangi libur)`
                    : ''}
                </p>
              </div>
            ) : (
              <p className="text-base-content/70">
                Belum ada Jadwal Mengajar terdaftar untuk{' '}
                <strong>
                  {selectedAssignment.className} · {selectedAssignment.subjectName}
                </strong>
                . Anda tetap dapat mengisi alokasi JP dan pertemuan per minggu secara manual.
              </p>
            )}
          </div>

          {scheduleHint?.hasSchedule ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              icon={Sparkles}
              disabled={disabled}
              onClick={onApplyScheduleHint}
            >
              Terapkan dari Jadwal
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export interface ProtaFormSectionProps {
  form: TeachingDocumentFormApi
  calendarContext: TeachingDocumentCalendarContextDto
  selectedAssignment: TeachingDocumentAssignmentOptionDto | null
  onApplyScheduleHint: () => void
  hasSubmitted: boolean
  disabled: boolean
}

// Form Standar Kurikulum Merdeka untuk Program Tahunan (Prota) berbasis TanStack React Form
export function ProtaFormSection({
  form,
  calendarContext,
  selectedAssignment,
  onApplyScheduleHint,
  hasSubmitted,
  disabled,
}: ProtaFormSectionProps) {
  return (
    <section className="space-y-5 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
      <div className="border-b border-base-300 pb-3">
        <h2 className="text-sm font-semibold text-base-content">
          Komponen Program Tahunan (Prota — Standar Kurikulum Merdeka)
        </h2>
        <p className="mt-0.5 text-xs text-base-content/65">
          Petakan seluruh Tujuan Pembelajaran / Lingkup Materi ke Semester Ganjil dan Genap
          berdasarkan hari efektif kalender akademik.
        </p>
      </div>

      <form.Subscribe
        selector={(state) => ({
          jpPerWeek: toSafeNumber(state.values.prota.jpPerWeek),
          meetingsPerWeek: toSafeNumber(state.values.prota.meetingsPerWeek),
          items: state.values.prota.items,
        })}
      >
        {({ jpPerWeek, meetingsPerWeek, items }) => {
          const totalJp = items.reduce((sum, item) => sum + toSafeNumber(item.jpAllocation), 0)
          return (
            <CalendarAndScheduleHelperBanner
              mode="prota"
              calendarContext={calendarContext}
              selectedAssignment={selectedAssignment}
              jpPerWeek={jpPerWeek}
              meetingsPerWeek={meetingsPerWeek}
              plannedTotalJp={totalJp}
              onApplyScheduleHint={onApplyScheduleHint}
              disabled={disabled}
            />
          )
        }}
      </form.Subscribe>

      {/* Fase & Alokasi Mingguan */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <form.Field name="prota.phase">
          {(field) => (
            <Select
              field={field}
              label="Fase Kurikulum Merdeka"
              options={CURRICULUM_PHASE_OPTIONS}
              placeholder=""
              required
              disabled={disabled}
              showErrorAlways={hasSubmitted}
            />
          )}
        </form.Field>

        <form.Field name="prota.jpPerWeek">
          {(field) => (
            <Input
              type="number"
              field={field}
              label="Alokasi JP per Minggu"
              min={1}
              max={40}
              step={1}
              required
              disabled={disabled}
              showErrorAlways={hasSubmitted}
            />
          )}
        </form.Field>

        <form.Field name="prota.meetingsPerWeek">
          {(field) => (
            <Input
              type="number"
              field={field}
              label="Pertemuan per Minggu"
              min={1}
              max={10}
              step={1}
              required
              disabled={disabled}
              showErrorAlways={hasSubmitted}
            />
          )}
        </form.Field>
      </div>

      {/* Daftar Alokasi Materi / TP */}
      <form.Field name="prota.items" mode="array">
        {(itemsField) => {
          const items = itemsField.state.value
          const ganjilJp = items
            .filter((item) => item.semester === 'ganjil')
            .reduce((sum, item) => sum + toSafeNumber(item.jpAllocation), 0)
          const genapJp = items
            .filter((item) => item.semester === 'genap')
            .reduce((sum, item) => sum + toSafeNumber(item.jpAllocation), 0)
          const totalJp = ganjilJp + genapJp
          const arrayError = hasSubmitted ? extractFieldError(itemsField.state.meta.errors) : undefined

          const handleAddItem = (semester: 'ganjil' | 'genap') => {
            const nextIndex = items.length + 1
            const defaultJp = Math.max(2, toSafeNumber(form.getFieldValue('prota.jpPerWeek'), 2))
            itemsField.pushValue({
              semester,
              code: `ATP-${nextIndex}`,
              topic: '',
              jpAllocation: defaultJp,
              notes: '',
            })
          }

          return (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-base-content">
                    Rincian Alokasi Waktu Tahunan <span className="text-error">*</span>
                  </p>
                  <p className="text-xs text-base-content/65 tabular-nums">
                    {items.length} baris · Ganjil: {ganjilJp} JP · Genap: {genapJp} JP · Total:{' '}
                    <strong className="text-base-content">{totalJp} JP</strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={Plus}
                    disabled={disabled || items.length >= 60}
                    onClick={() => handleAddItem('ganjil')}
                  >
                    Tambah Ganjil
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={Plus}
                    disabled={disabled || items.length >= 60}
                    onClick={() => handleAddItem('genap')}
                  >
                    Tambah Genap
                  </Button>
                </div>
              </div>

              <FieldError message={arrayError} />

              <div className="space-y-3">
                {items.map((item, idx) => (
                  <div
                    key={`prota-row-${idx}`}
                    className="space-y-3 rounded-field border border-base-300 bg-base-200/35 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                          Baris #{idx + 1}
                        </span>
                        <Badge variant={item.semester === 'ganjil' ? 'primary' : 'info'} size="xs">
                          Semester {item.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
                        </Badge>
                      </div>
                      {items.length > 1 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          icon={Trash2}
                          disabled={disabled}
                          onClick={() => itemsField.removeValue(idx)}
                          className="text-error hover:bg-error/10 hover:text-error"
                        >
                          Hapus
                        </Button>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-3">
                        <form.Field name={`prota.items[${idx}].semester`}>
                          {(field) => (
                            <Select
                              field={field}
                              label="Semester"
                              options={PROTA_SEMESTER_OPTIONS}
                              placeholder=""
                              size="sm"
                              required
                              disabled={disabled}
                              showErrorAlways={hasSubmitted}
                            />
                          )}
                        </form.Field>
                      </div>

                      <div className="sm:col-span-3">
                        <form.Field name={`prota.items[${idx}].code`}>
                          {(field) => (
                            <Input
                              field={field}
                              label="Kode Unit / TP"
                              placeholder="ATP-1 / Bab 1"
                              maxLength={30}
                              size="sm"
                              required
                              disabled={disabled}
                              showErrorAlways={hasSubmitted}
                            />
                          )}
                        </form.Field>
                      </div>

                      <div className="sm:col-span-3">
                        <form.Field name={`prota.items[${idx}].jpAllocation`}>
                          {(field) => (
                            <Input
                              type="number"
                              field={field}
                              label="Alokasi JP"
                              min={1}
                              max={200}
                              step={1}
                              size="sm"
                              required
                              disabled={disabled}
                              showErrorAlways={hasSubmitted}
                            />
                          )}
                        </form.Field>
                      </div>

                      <div className="sm:col-span-3">
                        <form.Field name={`prota.items[${idx}].notes`}>
                          {(field) => (
                            <Input
                              field={field}
                              label="Keterangan (Opsional)"
                              placeholder="Mis. Termasuk STS / Proyek P5"
                              maxLength={300}
                              size="sm"
                              disabled={disabled}
                              showErrorAlways={hasSubmitted}
                            />
                          )}
                        </form.Field>
                      </div>
                    </div>

                    <form.Field name={`prota.items[${idx}].topic`}>
                      {(field) => (
                        <TextareaField
                          field={field}
                          label="Tujuan Pembelajaran / Lingkup Materi"
                          rows={2}
                          maxLength={600}
                          size="sm"
                          required
                          disabled={disabled}
                          showErrorAlways={hasSubmitted}
                          placeholder="Contoh: Bilangan Bulat dan Pecahan — memahami konsep, operasi hitung, serta penerapan dalam soal cerita."
                        />
                      )}
                    </form.Field>
                  </div>
                ))}
              </div>
            </div>
          )
        }}
      </form.Field>

      <form.Field name="prota.notes">
        {(field) => (
          <TextareaField
            field={field}
            label="Catatan Penyesuaian Tahunan (Opsional)"
            rows={2}
            maxLength={2000}
            disabled={disabled}
            showErrorAlways={hasSubmitted}
            placeholder="Catatan cadangan jam remedial/pengayaan, asesmen sumatif, atau penyesuaian kalender sekolah..."
          />
        )}
      </form.Field>
    </section>
  )
}

export interface ProsemFormSectionProps {
  form: TeachingDocumentFormApi
  calendarContext: TeachingDocumentCalendarContextDto
  selectedAssignment: TeachingDocumentAssignmentOptionDto | null
  onApplyScheduleHint: () => void
  hasSubmitted: boolean
  disabled: boolean
}

// Form Standar Kurikulum Merdeka untuk Program Semester (Prosem) berbasis TanStack React Form
export function ProsemFormSection({
  form,
  calendarContext,
  selectedAssignment,
  onApplyScheduleHint,
  hasSubmitted,
  disabled,
}: ProsemFormSectionProps) {
  return (
    <section className="space-y-5 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
      <div className="border-b border-base-300 pb-3">
        <h2 className="text-sm font-semibold text-base-content">
          Komponen Program Semester (Prosem — Standar Kurikulum Merdeka)
        </h2>
        <p className="mt-0.5 text-xs text-base-content/65">
          Susun distribusi Tujuan Pembelajaran, rencana jumlah pertemuan, dan tandai minggu
          pelaksanaan tiap bulan mengacu Kalender Akademik.
        </p>
      </div>

      <form.Subscribe
        selector={(state) => ({
          semester: state.values.prosem.semester,
          jpPerWeek: toSafeNumber(state.values.prosem.jpPerWeek),
          meetingsPerWeek: toSafeNumber(state.values.prosem.meetingsPerWeek),
          items: state.values.prosem.items,
        })}
      >
        {({ semester, jpPerWeek, meetingsPerWeek, items }) => {
          const totalJp = items.reduce((sum, item) => sum + toSafeNumber(item.jpAllocation), 0)
          const totalPlannedMeetings = items.reduce(
            (sum, item) => sum + toSafeNumber(item.plannedMeetings),
            0,
          )
          return (
            <>
              <CalendarAndScheduleHelperBanner
                mode="prosem"
                calendarContext={calendarContext}
                selectedAssignment={selectedAssignment}
                selectedSemester={semester}
                jpPerWeek={jpPerWeek}
                meetingsPerWeek={meetingsPerWeek}
                plannedTotalJp={totalJp}
                plannedTotalMeetings={totalPlannedMeetings}
                onApplyScheduleHint={onApplyScheduleHint}
                disabled={disabled}
              />

              {/* Info keterhubungan Prosem disetujui dengan Dasbor Progres */}
              <div className="flex items-start gap-2 rounded-field border border-success/35 bg-success/10 px-3.5 py-2.5 text-xs text-base-content">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                <span>
                  <strong>Terhubung ke Dasbor Progres:</strong> Setelah Prosem ini{' '}
                  <strong>Disetujui Kepala Sekolah</strong>, total{' '}
                  <strong className="tabular-nums">
                    {totalPlannedMeetings} rencana pertemuan
                  </strong>{' '}
                  di bawah akan otomatis menjadi target ketercapaian materi pada Dasbor Guru dan
                  Kepala Sekolah.
                </span>
              </div>
            </>
          )
        }}
      </form.Subscribe>

      {/* Identitas Fase, Semester, JP/minggu, Pertemuan/minggu */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <form.Field name="prosem.phase">
          {(field) => (
            <Select
              field={field}
              label="Fase Kurikulum Merdeka"
              options={CURRICULUM_PHASE_OPTIONS}
              placeholder=""
              required
              disabled={disabled}
              showErrorAlways={hasSubmitted}
            />
          )}
        </form.Field>

        <form.Field name="prosem.semester">
          {(field) => (
            <Select
              field={field}
              label="Semester"
              options={PROTA_SEMESTER_OPTIONS}
              placeholder=""
              required
              disabled={disabled}
              showErrorAlways={hasSubmitted}
            />
          )}
        </form.Field>

        <form.Field name="prosem.jpPerWeek">
          {(field) => (
            <Input
              type="number"
              field={field}
              label="Alokasi JP per Minggu"
              min={1}
              max={40}
              step={1}
              required
              disabled={disabled}
              showErrorAlways={hasSubmitted}
            />
          )}
        </form.Field>

        <form.Field name="prosem.meetingsPerWeek">
          {(field) => (
            <Input
              type="number"
              field={field}
              label="Pertemuan per Minggu"
              min={1}
              max={10}
              step={1}
              required
              disabled={disabled}
              showErrorAlways={hasSubmitted}
            />
          )}
        </form.Field>
      </div>

      {/* Daftar TP & Distribusi Minggu */}
      <form.Subscribe selector={(state) => state.values.prosem.semester}>
        {(selectedSemester) => {
          const targetSemesterCalendar =
            calendarContext.schoolYearSemesters.find((s) => s.semester === selectedSemester) ??
            calendarContext.activeSemester
          const months = targetSemesterCalendar?.months ?? []

          return (
            <form.Field name="prosem.items" mode="array">
              {(itemsField) => {
                const items = itemsField.state.value
                const totalJp = items.reduce(
                  (sum, item) => sum + toSafeNumber(item.jpAllocation),
                  0,
                )
                const totalPlannedMeetings = items.reduce(
                  (sum, item) => sum + toSafeNumber(item.plannedMeetings),
                  0,
                )
                const arrayError = hasSubmitted
                  ? extractFieldError(itemsField.state.meta.errors)
                  : undefined

                const handleAddItem = () => {
                  const nextIndex = items.length + 1
                  const defaultJp = Math.max(
                    2,
                    toSafeNumber(form.getFieldValue('prosem.jpPerWeek'), 2),
                  )
                  const defaultMeetings = Math.max(
                    1,
                    toSafeNumber(form.getFieldValue('prosem.meetingsPerWeek'), 1),
                  )
                  itemsField.pushValue({
                    code: `TP-${nextIndex}`,
                    topic: '',
                    jpAllocation: defaultJp,
                    plannedMeetings: defaultMeetings,
                    scheduledWeeks: [],
                    notes: '',
                  })
                }

                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-base-content">
                          Distribusi Materi, Rencana Pertemuan &amp; Minggu Pelaksanaan{' '}
                          <span className="text-error">*</span>
                        </p>
                        <p className="text-xs text-base-content/65 tabular-nums">
                          {items.length} materi · Total {totalJp} JP · Total{' '}
                          <strong className="text-base-content">
                            {totalPlannedMeetings} pertemuan
                          </strong>
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon={Plus}
                        disabled={disabled || items.length >= 60}
                        onClick={handleAddItem}
                      >
                        Tambah Materi / TP
                      </Button>
                    </div>

                    <FieldError message={arrayError} />

                    <div className="space-y-4">
                      {items.map((item, idx) => (
                        <div
                          key={`prosem-row-${idx}`}
                          className="space-y-3 rounded-field border border-base-300 bg-base-200/35 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                                Materi #{idx + 1}
                              </span>
                              {item.scheduledWeeks.length > 0 ? (
                                <Badge variant="info" size="xs">
                                  {item.scheduledWeeks.length} minggu dipilih
                                </Badge>
                              ) : null}
                            </div>
                            {items.length > 1 ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                icon={Trash2}
                                disabled={disabled}
                                onClick={() => itemsField.removeValue(idx)}
                                className="text-error hover:bg-error/10 hover:text-error"
                              >
                                Hapus
                              </Button>
                            ) : null}
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                            <div className="sm:col-span-3">
                              <form.Field name={`prosem.items[${idx}].code`}>
                                {(field) => (
                                  <Input
                                    field={field}
                                    label="Kode TP"
                                    placeholder="TP-1"
                                    maxLength={30}
                                    size="sm"
                                    required
                                    disabled={disabled}
                                    showErrorAlways={hasSubmitted}
                                  />
                                )}
                              </form.Field>
                            </div>

                            <div className="sm:col-span-3">
                              <form.Field name={`prosem.items[${idx}].jpAllocation`}>
                                {(field) => (
                                  <Input
                                    type="number"
                                    field={field}
                                    label="Alokasi JP"
                                    min={1}
                                    max={200}
                                    step={1}
                                    size="sm"
                                    required
                                    disabled={disabled}
                                    showErrorAlways={hasSubmitted}
                                  />
                                )}
                              </form.Field>
                            </div>

                            <div className="sm:col-span-3">
                              <form.Field name={`prosem.items[${idx}].plannedMeetings`}>
                                {(field) => (
                                  <Input
                                    type="number"
                                    field={field}
                                    label="Rencana Pertemuan"
                                    min={1}
                                    max={100}
                                    step={1}
                                    size="sm"
                                    required
                                    disabled={disabled}
                                    showErrorAlways={hasSubmitted}
                                  />
                                )}
                              </form.Field>
                            </div>

                            <div className="sm:col-span-3">
                              <form.Field name={`prosem.items[${idx}].notes`}>
                                {(field) => (
                                  <Input
                                    field={field}
                                    label="Keterangan (Opsional)"
                                    placeholder="Mis. Asesmen Formatif 1"
                                    maxLength={300}
                                    size="sm"
                                    disabled={disabled}
                                    showErrorAlways={hasSubmitted}
                                  />
                                )}
                              </form.Field>
                            </div>
                          </div>

                          <form.Field name={`prosem.items[${idx}].topic`}>
                            {(field) => (
                              <TextareaField
                                field={field}
                                label="Tujuan Pembelajaran / Materi Pokok"
                                rows={2}
                                maxLength={600}
                                size="sm"
                                required
                                disabled={disabled}
                                showErrorAlways={hasSubmitted}
                                placeholder="Contoh: Peserta didik mampu menyelesaikan persamaan linear satu variabel dan menerapkannya pada masalah sehari-hari."
                              />
                            )}
                          </form.Field>

                          {/* Kisi minggu pelaksanaan per bulan dari Kalender Akademik memakai Button standar */}
                          {months.length > 0 ? (
                            <form.Field name={`prosem.items[${idx}].scheduledWeeks`}>
                              {(weeksField) => {
                                const scheduledWeeks = weeksField.state.value ?? []
                                const weeksError = hasSubmitted
                                  ? extractFieldError(weeksField.state.meta.errors)
                                  : undefined

                                const handleToggleWeek = (weekKey: string) => {
                                  const exists = scheduledWeeks.includes(weekKey)
                                  const nextWeeks = exists
                                    ? scheduledWeeks.filter((w) => w !== weekKey)
                                    : [...scheduledWeeks, weekKey].sort()
                                  weeksField.handleChange(nextWeeks)
                                }

                                return (
                                  <div className="space-y-2 rounded-field border border-base-300 bg-base-100 p-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="flex items-center gap-1.5 text-xs font-medium text-base-content">
                                        <Calendar
                                          className="h-3.5 w-3.5 text-primary"
                                          aria-hidden="true"
                                        />
                                        <span>
                                          Jadwal Minggu Pelaksanaan (Opsional — berbasis Kalender
                                          Akademik)
                                        </span>
                                      </span>
                                      <span className="text-[11px] text-base-content/60">
                                        M1–M5 = Minggu ke-1 s.d. ke-5 · Abu = Libur penuh
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                      {months.map((month) => (
                                        <div
                                          key={month.yearMonth}
                                          className="rounded-field border border-base-300/80 bg-base-200/30 p-2"
                                        >
                                          <div className="mb-1.5 flex items-center justify-between gap-1 text-[11px]">
                                            <span className="font-semibold text-base-content">
                                              {month.label}
                                            </span>
                                            <span className="text-base-content/65 tabular-nums">
                                              {month.effectiveDays} hr efektif
                                            </span>
                                          </div>
                                          <div className="grid grid-cols-5 gap-1">
                                            {month.weeks.map((week) => {
                                              const selected = scheduledWeeks.includes(week.key)
                                              const isUnavailable =
                                                !week.hasSchoolDays || week.isFullHoliday
                                              return (
                                                <Button
                                                  key={week.key}
                                                  type="button"
                                                  size="xs"
                                                  variant={
                                                    isUnavailable
                                                      ? 'ghost'
                                                      : selected
                                                        ? 'primary'
                                                        : 'outline'
                                                  }
                                                  disabled={disabled || isUnavailable}
                                                  title={
                                                    !week.hasSchoolDays
                                                      ? 'Di luar rentang tanggal semester'
                                                      : week.isFullHoliday
                                                        ? 'Libur penuh di Kalender Akademik'
                                                        : `${month.label} Minggu ${week.weekNumber}: ${week.effectiveDays} hari efektif`
                                                  }
                                                  onClick={() => handleToggleWeek(week.key)}
                                                  className={`min-h-8! px-1! text-[11px] tabular-nums ${
                                                    isUnavailable
                                                      ? 'border border-base-300/60 bg-base-200 text-base-content/35 line-through'
                                                      : selected
                                                        ? ''
                                                        : 'border-base-300 bg-base-100 text-base-content hover:border-primary/60 hover:bg-primary/10'
                                                  }`}
                                                >
                                                  M{week.weekNumber}
                                                </Button>
                                              )
                                            })}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                    <FieldError message={weeksError} />
                                  </div>
                                )
                              }}
                            </form.Field>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              }}
            </form.Field>
          )
        }}
      </form.Subscribe>

      <form.Field name="prosem.notes">
        {(field) => (
          <TextareaField
            field={field}
            label="Catatan Pelaksanaan Semester (Opsional)"
            rows={2}
            maxLength={2000}
            disabled={disabled}
            showErrorAlways={hasSubmitted}
            placeholder="Catatan jadwal STS/SAS, cadangan jam remedial, atau penyesuaian kegiatan sekolah..."
          />
        )}
      </form.Field>
    </section>
  )
}
