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
  UserCheck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type { TeacherDashboardDataDto } from '@/shared/types/dashboard'
import { formatDashboardDateLong, formatMetricNumber } from '../utils/dashboard-format'
import { AttendanceChartCard } from './attendance-chart-card'

export interface TeacherDashboardProps {
  data: TeacherDashboardDataDto
  todayDate: string
  isHomeroomTeacher: boolean
  attendanceRule: AttendanceRuleSummaryDto
}

// Tampilan Dasbor khusus Guru & Wali Kelas: jadwal mengajar hari ini + grafik kehadiran kelas yang diampu
export function TeacherDashboard({
  data,
  todayDate,
  isHomeroomTeacher,
  attendanceRule,
}: TeacherDashboardProps) {
  const navigate = useNavigate()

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
            <span>Status Perwalian</span>
            <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 text-lg font-semibold text-base-content">
            {isHomeroomTeacher && data.homeroomClasses.length > 0
              ? data.homeroomClasses.map((c) => c.name).join(', ')
              : 'Guru Mata Pelajaran'}
          </p>
          {isHomeroomTeacher && data.homeroomClasses.length > 0 ? (
            <button
              type="button"
              onClick={() => void navigate({ to: '/kelas-perwalian' })}
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Buka Kelas Perwalian</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <p className="mt-1 text-xs text-base-content/60">
              {data.totalAssignments} penugasan aktif semester ini
            </p>
          )}
        </div>
      </div>

      {/* Konten utama: Jadwal Hari Ini + Grafik Kehadiran */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-box border border-base-300 bg-base-100 p-5 xl:col-span-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-base-content">Jadwal Mengajar Hari Ini</h2>
              <p className="mt-0.5 text-sm text-base-content/70">{todayFormatted}</p>
            </div>
            <button
              type="button"
              onClick={() => void navigate({ to: '/jadwal-mengajar' })}
              className="btn btn-ghost btn-xs min-h-8 gap-1 text-primary"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {data.todaySchedules.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="Tidak ada jadwal mengajar hari ini"
              description="Anda tidak memiliki sesi terjadwal pada hari ini. Anda tetap bisa melihat jadwal mingguan atau mencatat jurnal secara manual."
              action={
                <button
                  type="button"
                  onClick={() => void navigate({ to: '/jadwal-mengajar' })}
                  className="btn btn-outline btn-sm min-h-10 border-base-300 text-base-content"
                >
                  Lihat Jadwal Mingguan
                </button>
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
                      <Badge variant="primary" size="xs">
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
                    <p className="truncate text-sm font-medium text-base-content">
                      {slot.subjectName}
                    </p>
                    <p className="text-xs text-base-content/60">Kode {slot.subjectCode}</p>
                  </div>

                  <button
                    type="button"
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
                    className={
                      slot.journalFilledToday
                        ? 'btn btn-outline btn-xs min-h-9 shrink-0 gap-1.5 border-base-300 text-base-content'
                        : 'btn btn-primary btn-xs min-h-9 shrink-0 gap-1.5'
                    }
                  >
                    {slot.journalFilledToday ? (
                      <>
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ubah Jurnal</span>
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Catat Jurnal</span>
                      </>
                    )}
                  </button>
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
    </div>
  )
}
