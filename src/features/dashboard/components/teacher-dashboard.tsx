import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  BookOpenText,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Pencil,
  Plus,
  Target,
  UserCheck,
} from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type { CalendarHolidayMarkerDto } from '@/shared/types/calendar'
import type { TeacherDashboardDataDto } from '@/shared/types/dashboard'
import { formatDashboardDateLong, formatMetricNumber } from '../utils/dashboard-format'
import { AttendanceChartCard } from './attendance-chart-card'
import { MaterialProgressChartCard } from './material-progress-chart-card'
import { MaterialTargetModal } from './material-target-modal'

export interface TeacherDashboardProps {
  data: TeacherDashboardDataDto
  todayDate: string
  todayHolidays?: CalendarHolidayMarkerDto[]
  isHomeroomTeacher: boolean
  attendanceRule: AttendanceRuleSummaryDto
}

// Tampilan Dasbor khusus Guru & Wali Kelas: jadwal mengajar hari ini + grafik kehadiran kelas yang diampu
export function TeacherDashboard({
  data,
  todayDate,
  todayHolidays = [],
  isHomeroomTeacher,
  attendanceRule,
}: TeacherDashboardProps) {
  const navigate = useNavigate()
  const [targetModalOpen, setTargetModalOpen] = useState(false)

  const filledTodayCount = data.todaySchedules.filter((item) => item.journalFilledToday).length
  const todayFormatted = formatDashboardDateLong(todayDate)

  return (
    <div className="space-y-6">
      {/* Ringkasan singkat hari ini */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Jadwal Hari Ini</span>
            <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {data.todaySchedules.length}
          </p>
          <p className="mt-1 text-xs text-base-content/60">sesi mengajar terjadwal</p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Jurnal Hari Ini</span>
            <BookOpenText className="h-4 w-4 text-success" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {filledTodayCount}/{data.todaySchedules.length}
          </p>
          <p className="mt-1 text-xs text-base-content/60">sesi sudah dicatat jurnalnya</p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Rata-rata Kehadiran</span>
            <ClipboardCheck className="h-4 w-4 text-info" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {formatMetricNumber(data.averageAttendancePercentage, '%')}
          </p>
          <p className="mt-1 text-xs text-base-content/60">
            dari {data.totalAssignments} kelas &amp; mapel diampu
          </p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Progres Materi</span>
            <Target className="h-4 w-4 text-info" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {formatMetricNumber(data.averageMaterialProgressPercentage, '%')}
          </p>
          <p className="mt-1 text-xs text-base-content/60">
            {data.configuredTargetCount}/{data.totalAssignments} kelas punya target
            {isHomeroomTeacher && data.homeroomClasses.length > 0
              ? ` · Wali ${data.homeroomClasses.map((c) => c.name).join(', ')}`
              : ''}
          </p>
        </div>
      </div>

      {/* Konten utama: Jadwal Hari Ini + Grafik Kehadiran */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-box border border-base-300 bg-base-100 p-5 xl:col-span-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-base-content">Jadwal Mengajar Hari Ini</h2>
                {todayHolidays.length > 0 ? (
                  <Badge variant="warning" size="xs">
                    Hari Libur
                  </Badge>
                ) : null}
              </div>
              <p className="mt-0.5 text-sm text-base-content/70">{todayFormatted}</p>
            </div>
            <Button
              variant="ghost"
              size="xs"
              trailingIcon={ArrowRight}
              onClick={() => void navigate({ to: '/jadwal-mengajar' })}
              className="text-primary"
            >
              Lihat Semua
            </Button>
          </div>

          {todayHolidays.length > 0 ? (
            <div className="mb-3 rounded-field border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-base-content/85">
              Tercatat libur ({todayHolidays.map((h) => h.description).join(', ')}). Jadwal tatap
              muka ditiadakan kecuali ada kegiatan pengganti.
            </div>
          ) : null}

          {data.todaySchedules.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="Tidak ada jadwal mengajar hari ini"
              description="Anda tidak memiliki sesi terjadwal pada hari ini. Anda tetap bisa melihat jadwal mingguan atau mencatat jurnal secara manual."
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void navigate({ to: '/jadwal-mengajar' })}
                >
                  Lihat Jadwal Mingguan
                </Button>
              }
            />
          ) : (
            <ul className="space-y-3">
              {data.todaySchedules.map((slot) => (
                <li
                  key={slot.scheduleId}
                  className="flex flex-col gap-3 rounded-field border border-base-300 bg-base-200/40 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-primary">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {slot.startTime}–{slot.endTime}
                      </span>
                      <Badge variant="neutral" size="xs">
                        {slot.className}
                      </Badge>
                      {slot.journalFilledToday ? (
                        <Badge variant="success" size="xs" icon={CheckCircle2}>
                          Jurnal Terisi
                        </Badge>
                      ) : (
                        <Badge variant="warning" size="xs">
                          Belum Diisi
                        </Badge>
                      )}
                    </div>
                    <SubjectLabel
                      code={slot.subjectCode}
                      name={slot.subjectName}
                      truncate
                      nameClassName="text-sm font-medium text-base-content"
                    />
                  </div>

                  <Button
                    variant={slot.journalFilledToday ? 'outline' : 'primary'}
                    size="xs"
                    icon={slot.journalFilledToday ? Pencil : Plus}
                    onClick={() =>
                      void navigate({
                        to: '/jurnal-mengajar/catat',
                        search: {
                          assignmentId: slot.subjectAssignmentId,
                          date: todayDate,
                          journalId: slot.todayJournalId ?? '',
                          redirect: '/dasbor',
                        },
                      })
                    }
                    className="min-h-9! gap-1.5"
                  >
                    {slot.journalFilledToday ? 'Ubah Jurnal' : 'Catat Jurnal'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="xl:col-span-7">
          <AttendanceChartCard
            title="Grafik Kehadiran Kelas yang Diampu"
            description="Persentase kehadiran siswa per kelas dan mata pelajaran pada semester aktif."
            points={data.attendanceChart}
            averagePercentage={data.averageAttendancePercentage}
            attendanceRule={attendanceRule}
            emptyDescription="Catat jurnal mengajar beserta presensi siswa terlebih dahulu agar grafik kehadiran kelas Anda muncul di sini."
          />
        </div>
      </div>

      {/* Grafik Progres Ketercapaian Materi Semester Ini */}
      <MaterialProgressChartCard
        items={data.materialProgress}
        averagePercentage={data.averageMaterialProgressPercentage}
        configuredTargetCount={data.configuredTargetCount}
        laggingAssignmentCount={data.laggingAssignmentCount}
        onOpenTargetModal={() => setTargetModalOpen(true)}
      />

      {isHomeroomTeacher && data.homeroomClasses.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-box border border-base-300 bg-base-100 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 text-base-content/85">
            <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              Anda tercatat sebagai Wali Kelas{' '}
              <strong>{data.homeroomClasses.map((c) => c.name).join(', ')}</strong>.
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            trailingIcon={ArrowRight}
            onClick={() => void navigate({ to: '/kelas-perwalian' })}
          >
            Buka Kelas Perwalian
          </Button>
        </div>
      ) : null}

      <MaterialTargetModal
        open={targetModalOpen}
        assignments={data.materialProgress}
        onClose={() => setTargetModalOpen(false)}
      />
    </div>
  )
}
