import {
  Calendar,
  CalendarCheck2,
  Clock,
  Info,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getSchoolDaysRangeLabel } from '@/shared/constants/calendar'
import {
  CURRICULUM_PHASE_OPTIONS,
  type CurriculumPhase,
  PROTA_SEMESTER_OPTIONS,
} from '@/shared/constants/teaching-document'
import type {
  ProsemContent,
  ProsemItem,
  ProtaContent,
  ProtaItem,
} from '@/shared/schemas/teaching-document'
import type {
  TeachingDocumentAssignmentOptionDto,
  TeachingDocumentCalendarContextDto,
  TeachingDocumentSemesterCalendarDto,
} from '@/shared/types/teaching-document'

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
  const semestersWithDates = semesterCalendars.filter((s) => s.hasDateRange && s.effectiveWeeks !== null)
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
  value: ProtaContent
  onChange: (next: ProtaContent) => void
  calendarContext: TeachingDocumentCalendarContextDto
  selectedAssignment: TeachingDocumentAssignmentOptionDto | null
  fieldErrors: Record<string, string>
  clearFieldError: (key: string) => void
  onApplyScheduleHint: () => void
  disabled: boolean
}

// Form Standar Kurikulum Merdeka untuk Program Tahunan (Prota)
export function ProtaFormSection({
  value,
  onChange,
  calendarContext,
  selectedAssignment,
  fieldErrors,
  clearFieldError,
  onApplyScheduleHint,
  disabled,
}: ProtaFormSectionProps) {
  const ganjilJp = value.items
    .filter((item) => item.semester === 'ganjil')
    .reduce((sum, item) => sum + (Number.isFinite(Number(item.jpAllocation)) ? Number(item.jpAllocation) : 0), 0)
  const genapJp = value.items
    .filter((item) => item.semester === 'genap')
    .reduce((sum, item) => sum + (Number.isFinite(Number(item.jpAllocation)) ? Number(item.jpAllocation) : 0), 0)
  const totalJp = ganjilJp + genapJp

  const handleAddItem = (semester: 'ganjil' | 'genap') => {
    const nextIndex = value.items.length + 1
    onChange({
      ...value,
      items: [
        ...value.items,
        {
          semester,
          code: `ATP-${nextIndex}`,
          topic: '',
          jpAllocation: Math.max(2, value.jpPerWeek || 2),
          notes: '',
        },
      ],
    })
    clearFieldError('content.items')
  }

  const handleRemoveItem = (index: number) => {
    if (value.items.length <= 1) return
    onChange({
      ...value,
      items: value.items.filter((_, idx) => idx !== index),
    })
  }

  const handleUpdateItem = <K extends keyof ProtaItem>(
    index: number,
    field: K,
    nextVal: ProtaItem[K],
  ) => {
    onChange({
      ...value,
      items: value.items.map((item, idx) => (idx === index ? { ...item, [field]: nextVal } : item)),
    })
    clearFieldError(`content.items.${index}.${String(field)}`)
  }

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

      <CalendarAndScheduleHelperBanner
        mode="prota"
        calendarContext={calendarContext}
        selectedAssignment={selectedAssignment}
        jpPerWeek={value.jpPerWeek}
        meetingsPerWeek={value.meetingsPerWeek}
        plannedTotalJp={totalJp}
        onApplyScheduleHint={onApplyScheduleHint}
        disabled={disabled}
      />

      {/* Fase & Alokasi Mingguan */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="prota-phase" className="mb-1.5 block text-sm font-medium text-base-content">
            Fase Kurikulum Merdeka <span className="text-error">*</span>
          </label>
          <select
            id="prota-phase"
            value={value.phase}
            disabled={disabled}
            onChange={(event) => {
              onChange({ ...value, phase: event.target.value as CurriculumPhase })
              clearFieldError('content.phase')
            }}
            className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
          >
            {CURRICULUM_PHASE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="prota-jp-week"
            className="mb-1.5 block text-sm font-medium text-base-content"
          >
            Alokasi JP per Minggu <span className="text-error">*</span>
          </label>
          <input
            id="prota-jp-week"
            type="number"
            min={1}
            max={40}
            value={value.jpPerWeek}
            disabled={disabled}
            onChange={(event) => {
              onChange({ ...value, jpPerWeek: Number(event.target.value) })
              clearFieldError('content.jpPerWeek')
            }}
            className={`input min-h-11 w-full bg-base-100 tabular-nums text-base-content sm:min-h-10 ${
              fieldErrors['content.jpPerWeek'] ? 'input-error' : 'border-base-300'
            }`}
          />
          {fieldErrors['content.jpPerWeek'] ? (
            <p className="mt-1 text-xs font-medium text-error">{fieldErrors['content.jpPerWeek']}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="prota-meetings-week"
            className="mb-1.5 block text-sm font-medium text-base-content"
          >
            Pertemuan per Minggu <span className="text-error">*</span>
          </label>
          <input
            id="prota-meetings-week"
            type="number"
            min={1}
            max={10}
            value={value.meetingsPerWeek}
            disabled={disabled}
            onChange={(event) => {
              onChange({ ...value, meetingsPerWeek: Number(event.target.value) })
              clearFieldError('content.meetingsPerWeek')
            }}
            className={`input min-h-11 w-full bg-base-100 tabular-nums text-base-content sm:min-h-10 ${
              fieldErrors['content.meetingsPerWeek'] ? 'input-error' : 'border-base-300'
            }`}
          />
          {fieldErrors['content.meetingsPerWeek'] ? (
            <p className="mt-1 text-xs font-medium text-error">
              {fieldErrors['content.meetingsPerWeek']}
            </p>
          ) : null}
        </div>
      </div>

      {/* Daftar Alokasi Materi / TP */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-base-content">
              Rincian Alokasi Waktu Tahunan <span className="text-error">*</span>
            </p>
            <p className="text-xs text-base-content/65 tabular-nums">
              {value.items.length} baris · Ganjil: {ganjilJp} JP · Genap: {genapJp} JP · Total:{' '}
              <strong className="text-base-content">{totalJp} JP</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Plus}
              disabled={disabled || value.items.length >= 60}
              onClick={() => handleAddItem('ganjil')}
            >
              Tambah Ganjil
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Plus}
              disabled={disabled || value.items.length >= 60}
              onClick={() => handleAddItem('genap')}
            >
              Tambah Genap
            </Button>
          </div>
        </div>

        {fieldErrors['content.items'] ? (
          <p className="text-xs font-medium text-error">{fieldErrors['content.items']}</p>
        ) : null}

        <div className="space-y-3">
          {value.items.map((item, idx) => (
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
                {value.items.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    icon={Trash2}
                    disabled={disabled}
                    onClick={() => handleRemoveItem(idx)}
                    className="text-error hover:bg-error/10 hover:text-error"
                  >
                    Hapus
                  </Button>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label
                    htmlFor={`prota-sem-${idx}`}
                    className="mb-1 block text-xs font-medium text-base-content"
                  >
                    Semester <span className="text-error">*</span>
                  </label>
                  <select
                    id={`prota-sem-${idx}`}
                    value={item.semester}
                    disabled={disabled}
                    onChange={(event) =>
                      handleUpdateItem(idx, 'semester', event.target.value as 'ganjil' | 'genap')
                    }
                    className="select select-sm min-h-10 w-full border-base-300 bg-base-100 text-base-content"
                  >
                    {PROTA_SEMESTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor={`prota-code-${idx}`}
                    className="mb-1 block text-xs font-medium text-base-content"
                  >
                    Kode Unit / TP <span className="text-error">*</span>
                  </label>
                  <input
                    id={`prota-code-${idx}`}
                    type="text"
                    maxLength={30}
                    value={item.code}
                    disabled={disabled}
                    onChange={(event) => handleUpdateItem(idx, 'code', event.target.value)}
                    placeholder="ATP-1 / Bab 1"
                    className={`input input-sm min-h-10 w-full bg-base-100 text-base-content ${
                      fieldErrors[`content.items.${idx}.code`] ? 'input-error' : 'border-base-300'
                    }`}
                  />
                  {fieldErrors[`content.items.${idx}.code`] ? (
                    <p className="mt-1 text-xs text-error">
                      {fieldErrors[`content.items.${idx}.code`]}
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor={`prota-jp-${idx}`}
                    className="mb-1 block text-xs font-medium text-base-content"
                  >
                    Alokasi JP <span className="text-error">*</span>
                  </label>
                  <input
                    id={`prota-jp-${idx}`}
                    type="number"
                    min={1}
                    max={200}
                    value={item.jpAllocation}
                    disabled={disabled}
                    onChange={(event) =>
                      handleUpdateItem(idx, 'jpAllocation', Number(event.target.value))
                    }
                    className={`input input-sm min-h-10 w-full bg-base-100 tabular-nums text-base-content ${
                      fieldErrors[`content.items.${idx}.jpAllocation`]
                        ? 'input-error'
                        : 'border-base-300'
                    }`}
                  />
                  {fieldErrors[`content.items.${idx}.jpAllocation`] ? (
                    <p className="mt-1 text-xs text-error">
                      {fieldErrors[`content.items.${idx}.jpAllocation`]}
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor={`prota-note-${idx}`}
                    className="mb-1 block text-xs font-medium text-base-content"
                  >
                    Keterangan (Opsional)
                  </label>
                  <input
                    id={`prota-note-${idx}`}
                    type="text"
                    maxLength={300}
                    value={item.notes}
                    disabled={disabled}
                    onChange={(event) => handleUpdateItem(idx, 'notes', event.target.value)}
                    placeholder="Mis. Termasuk STS / Proyek P5"
                    className="input input-sm min-h-10 w-full border-base-300 bg-base-100 text-base-content"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`prota-topic-${idx}`}
                  className="mb-1 block text-xs font-medium text-base-content"
                >
                  Tujuan Pembelajaran / Lingkup Materi <span className="text-error">*</span>
                </label>
                <textarea
                  id={`prota-topic-${idx}`}
                  rows={2}
                  maxLength={600}
                  value={item.topic}
                  disabled={disabled}
                  onChange={(event) => handleUpdateItem(idx, 'topic', event.target.value)}
                  placeholder="Contoh: Bilangan Bulat dan Pecahan — memahami konsep, operasi hitung, serta penerapan dalam soal cerita."
                  className={`textarea w-full bg-base-100 text-sm text-base-content ${
                    fieldErrors[`content.items.${idx}.topic`] ? 'textarea-error' : 'textarea-bordered'
                  }`}
                />
                {fieldErrors[`content.items.${idx}.topic`] ? (
                  <p className="mt-1 text-xs text-error">
                    {fieldErrors[`content.items.${idx}.topic`]}
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="prota-notes" className="mb-1.5 block text-sm font-medium text-base-content">
          Catatan Penyesuaian Tahunan (Opsional)
        </label>
        <textarea
          id="prota-notes"
          rows={2}
          maxLength={2000}
          value={value.notes}
          disabled={disabled}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
          placeholder="Catatan cadangan jam remedial/pengayaan, asesmen sumatif, atau penyesuaian kalender sekolah..."
          className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
        />
      </div>
    </section>
  )
}

export interface ProsemFormSectionProps {
  value: ProsemContent
  onChange: (next: ProsemContent) => void
  calendarContext: TeachingDocumentCalendarContextDto
  selectedAssignment: TeachingDocumentAssignmentOptionDto | null
  fieldErrors: Record<string, string>
  clearFieldError: (key: string) => void
  onApplyScheduleHint: () => void
  disabled: boolean
}

// Form Standar Kurikulum Merdeka untuk Program Semester (Prosem) dengan kisi minggu berbasis Kalender Akademik
export function ProsemFormSection({
  value,
  onChange,
  calendarContext,
  selectedAssignment,
  fieldErrors,
  clearFieldError,
  onApplyScheduleHint,
  disabled,
}: ProsemFormSectionProps) {
  const totalJp = value.items.reduce(
    (sum, item) => sum + (Number.isFinite(Number(item.jpAllocation)) ? Number(item.jpAllocation) : 0),
    0,
  )
  const totalPlannedMeetings = value.items.reduce(
    (sum, item) =>
      sum + (Number.isFinite(Number(item.plannedMeetings)) ? Number(item.plannedMeetings) : 0),
    0,
  )

  const targetSemesterCalendar =
    calendarContext.schoolYearSemesters.find((s) => s.semester === value.semester) ??
    calendarContext.activeSemester
  const months = targetSemesterCalendar?.months ?? []

  const handleAddItem = () => {
    const nextIndex = value.items.length + 1
    onChange({
      ...value,
      items: [
        ...value.items,
        {
          code: `TP-${nextIndex}`,
          topic: '',
          jpAllocation: Math.max(2, value.jpPerWeek || 2),
          plannedMeetings: Math.max(1, value.meetingsPerWeek || 1),
          scheduledWeeks: [],
          notes: '',
        },
      ],
    })
    clearFieldError('content.items')
  }

  const handleRemoveItem = (index: number) => {
    if (value.items.length <= 1) return
    onChange({
      ...value,
      items: value.items.filter((_, idx) => idx !== index),
    })
  }

  const handleUpdateItem = <K extends keyof ProsemItem>(
    index: number,
    field: K,
    nextVal: ProsemItem[K],
  ) => {
    onChange({
      ...value,
      items: value.items.map((item, idx) => (idx === index ? { ...item, [field]: nextVal } : item)),
    })
    clearFieldError(`content.items.${index}.${String(field)}`)
  }

  const handleToggleWeek = (index: number, weekKey: string) => {
    const current = value.items[index]?.scheduledWeeks ?? []
    const exists = current.includes(weekKey)
    const nextWeeks = exists
      ? current.filter((w) => w !== weekKey)
      : [...current, weekKey].sort()
    handleUpdateItem(index, 'scheduledWeeks', nextWeeks)
  }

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

      <CalendarAndScheduleHelperBanner
        mode="prosem"
        calendarContext={calendarContext}
        selectedAssignment={selectedAssignment}
        selectedSemester={value.semester}
        jpPerWeek={value.jpPerWeek}
        meetingsPerWeek={value.meetingsPerWeek}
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
          <strong className="tabular-nums">{totalPlannedMeetings} rencana pertemuan</strong> di bawah
          akan otomatis menjadi target ketercapaian materi pada Dasbor Guru dan Kepala Sekolah.
        </span>
      </div>

      {/* Identitas Fase, Semester, JP/minggu, Pertemuan/minggu */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="prosem-phase"
            className="mb-1.5 block text-sm font-medium text-base-content"
          >
            Fase Kurikulum Merdeka <span className="text-error">*</span>
          </label>
          <select
            id="prosem-phase"
            value={value.phase}
            disabled={disabled}
            onChange={(event) => {
              onChange({ ...value, phase: event.target.value as CurriculumPhase })
              clearFieldError('content.phase')
            }}
            className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
          >
            {CURRICULUM_PHASE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="prosem-semester"
            className="mb-1.5 block text-sm font-medium text-base-content"
          >
            Semester <span className="text-error">*</span>
          </label>
          <select
            id="prosem-semester"
            value={value.semester}
            disabled={disabled}
            onChange={(event) => {
              onChange({ ...value, semester: event.target.value as 'ganjil' | 'genap' })
              clearFieldError('content.semester')
            }}
            className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
          >
            {PROTA_SEMESTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="prosem-jp-week"
            className="mb-1.5 block text-sm font-medium text-base-content"
          >
            Alokasi JP per Minggu <span className="text-error">*</span>
          </label>
          <input
            id="prosem-jp-week"
            type="number"
            min={1}
            max={40}
            value={value.jpPerWeek}
            disabled={disabled}
            onChange={(event) => {
              onChange({ ...value, jpPerWeek: Number(event.target.value) })
              clearFieldError('content.jpPerWeek')
            }}
            className={`input min-h-11 w-full bg-base-100 tabular-nums text-base-content sm:min-h-10 ${
              fieldErrors['content.jpPerWeek'] ? 'input-error' : 'border-base-300'
            }`}
          />
          {fieldErrors['content.jpPerWeek'] ? (
            <p className="mt-1 text-xs font-medium text-error">{fieldErrors['content.jpPerWeek']}</p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="prosem-meetings-week"
            className="mb-1.5 block text-sm font-medium text-base-content"
          >
            Pertemuan per Minggu <span className="text-error">*</span>
          </label>
          <input
            id="prosem-meetings-week"
            type="number"
            min={1}
            max={10}
            value={value.meetingsPerWeek}
            disabled={disabled}
            onChange={(event) => {
              onChange({ ...value, meetingsPerWeek: Number(event.target.value) })
              clearFieldError('content.meetingsPerWeek')
            }}
            className={`input min-h-11 w-full bg-base-100 tabular-nums text-base-content sm:min-h-10 ${
              fieldErrors['content.meetingsPerWeek'] ? 'input-error' : 'border-base-300'
            }`}
          />
          {fieldErrors['content.meetingsPerWeek'] ? (
            <p className="mt-1 text-xs font-medium text-error">
              {fieldErrors['content.meetingsPerWeek']}
            </p>
          ) : null}
        </div>
      </div>

      {/* Daftar TP & Distribusi Minggu */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-base-content">
              Distribusi Materi, Rencana Pertemuan &amp; Minggu Pelaksanaan{' '}
              <span className="text-error">*</span>
            </p>
            <p className="text-xs text-base-content/65 tabular-nums">
              {value.items.length} materi · Total {totalJp} JP · Total{' '}
              <strong className="text-base-content">{totalPlannedMeetings} pertemuan</strong>
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Plus}
            disabled={disabled || value.items.length >= 60}
            onClick={handleAddItem}
          >
            Tambah Materi / TP
          </Button>
        </div>

        {fieldErrors['content.items'] ? (
          <p className="text-xs font-medium text-error">{fieldErrors['content.items']}</p>
        ) : null}

        <div className="space-y-4">
          {value.items.map((item, idx) => (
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
                {value.items.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    icon={Trash2}
                    disabled={disabled}
                    onClick={() => handleRemoveItem(idx)}
                    className="text-error hover:bg-error/10 hover:text-error"
                  >
                    Hapus
                  </Button>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <label
                    htmlFor={`prosem-code-${idx}`}
                    className="mb-1 block text-xs font-medium text-base-content"
                  >
                    Kode TP <span className="text-error">*</span>
                  </label>
                  <input
                    id={`prosem-code-${idx}`}
                    type="text"
                    maxLength={30}
                    value={item.code}
                    disabled={disabled}
                    onChange={(event) => handleUpdateItem(idx, 'code', event.target.value)}
                    placeholder="TP-1"
                    className={`input input-sm min-h-10 w-full bg-base-100 text-base-content ${
                      fieldErrors[`content.items.${idx}.code`] ? 'input-error' : 'border-base-300'
                    }`}
                  />
                  {fieldErrors[`content.items.${idx}.code`] ? (
                    <p className="mt-1 text-xs text-error">
                      {fieldErrors[`content.items.${idx}.code`]}
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor={`prosem-jp-${idx}`}
                    className="mb-1 block text-xs font-medium text-base-content"
                  >
                    Alokasi JP <span className="text-error">*</span>
                  </label>
                  <input
                    id={`prosem-jp-${idx}`}
                    type="number"
                    min={1}
                    max={200}
                    value={item.jpAllocation}
                    disabled={disabled}
                    onChange={(event) =>
                      handleUpdateItem(idx, 'jpAllocation', Number(event.target.value))
                    }
                    className={`input input-sm min-h-10 w-full bg-base-100 tabular-nums text-base-content ${
                      fieldErrors[`content.items.${idx}.jpAllocation`]
                        ? 'input-error'
                        : 'border-base-300'
                    }`}
                  />
                  {fieldErrors[`content.items.${idx}.jpAllocation`] ? (
                    <p className="mt-1 text-xs text-error">
                      {fieldErrors[`content.items.${idx}.jpAllocation`]}
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor={`prosem-meetings-${idx}`}
                    className="mb-1 block text-xs font-medium text-base-content"
                  >
                    Rencana Pertemuan <span className="text-error">*</span>
                  </label>
                  <input
                    id={`prosem-meetings-${idx}`}
                    type="number"
                    min={1}
                    max={100}
                    value={item.plannedMeetings}
                    disabled={disabled}
                    onChange={(event) =>
                      handleUpdateItem(idx, 'plannedMeetings', Number(event.target.value))
                    }
                    className={`input input-sm min-h-10 w-full bg-base-100 tabular-nums text-base-content ${
                      fieldErrors[`content.items.${idx}.plannedMeetings`]
                        ? 'input-error'
                        : 'border-base-300'
                    }`}
                  />
                  {fieldErrors[`content.items.${idx}.plannedMeetings`] ? (
                    <p className="mt-1 text-xs text-error">
                      {fieldErrors[`content.items.${idx}.plannedMeetings`]}
                    </p>
                  ) : null}
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor={`prosem-note-${idx}`}
                    className="mb-1 block text-xs font-medium text-base-content"
                  >
                    Keterangan (Opsional)
                  </label>
                  <input
                    id={`prosem-note-${idx}`}
                    type="text"
                    maxLength={300}
                    value={item.notes}
                    disabled={disabled}
                    onChange={(event) => handleUpdateItem(idx, 'notes', event.target.value)}
                    placeholder="Mis. Asesmen Formatif 1"
                    className="input input-sm min-h-10 w-full border-base-300 bg-base-100 text-base-content"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`prosem-topic-${idx}`}
                  className="mb-1 block text-xs font-medium text-base-content"
                >
                  Tujuan Pembelajaran / Materi Pokok <span className="text-error">*</span>
                </label>
                <textarea
                  id={`prosem-topic-${idx}`}
                  rows={2}
                  maxLength={600}
                  value={item.topic}
                  disabled={disabled}
                  onChange={(event) => handleUpdateItem(idx, 'topic', event.target.value)}
                  placeholder="Contoh: Peserta didik mampu menyelesaikan persamaan linear satu variabel dan menerapkannya pada masalah sehari-hari."
                  className={`textarea w-full bg-base-100 text-sm text-base-content ${
                    fieldErrors[`content.items.${idx}.topic`] ? 'textarea-error' : 'textarea-bordered'
                  }`}
                />
                {fieldErrors[`content.items.${idx}.topic`] ? (
                  <p className="mt-1 text-xs text-error">
                    {fieldErrors[`content.items.${idx}.topic`]}
                  </p>
                ) : null}
              </div>

              {/* Kisi minggu pelaksanaan per bulan dari Kalender Akademik */}
              {months.length > 0 ? (
                <div className="space-y-2 rounded-field border border-base-300 bg-base-100 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-base-content">
                      <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>Jadwal Minggu Pelaksanaan (Opsional — berbasis Kalender Akademik)</span>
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
                          <span className="font-semibold text-base-content">{month.label}</span>
                          <span className="text-base-content/65 tabular-nums">
                            {month.effectiveDays} hr efektif
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-1">
                          {month.weeks.map((week) => {
                            const selected = item.scheduledWeeks.includes(week.key)
                            const isUnavailable = !week.hasSchoolDays || week.isFullHoliday
                            return (
                              <button
                                key={week.key}
                                type="button"
                                disabled={disabled || isUnavailable}
                                title={
                                  !week.hasSchoolDays
                                    ? 'Di luar rentang tanggal semester'
                                    : week.isFullHoliday
                                      ? 'Libur penuh di Kalender Akademik'
                                      : `${month.label} Minggu ${week.weekNumber}: ${week.effectiveDays} hari efektif`
                                }
                                onClick={() => handleToggleWeek(idx, week.key)}
                                className={`min-h-8 rounded text-[11px] font-medium transition-colors tabular-nums ${
                                  isUnavailable
                                    ? 'cursor-not-allowed border border-base-300/60 bg-base-200 text-base-content/35 line-through'
                                    : selected
                                      ? 'cursor-pointer border border-primary bg-primary text-primary-content'
                                      : 'cursor-pointer border border-base-300 bg-base-100 text-base-content hover:border-primary/60 hover:bg-primary/10'
                                }`}
                              >
                                M{week.weekNumber}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="prosem-notes" className="mb-1.5 block text-sm font-medium text-base-content">
          Catatan Pelaksanaan Semester (Opsional)
        </label>
        <textarea
          id="prosem-notes"
          rows={2}
          maxLength={2000}
          value={value.notes}
          disabled={disabled}
          onChange={(event) => onChange({ ...value, notes: event.target.value })}
          placeholder="Catatan jadwal STS/SAS, cadangan jam remedial, atau penyesuaian kegiatan sekolah..."
          className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
        />
      </div>
    </section>
  )
}
