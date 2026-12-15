import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  BarChart3,
  BookOpenText,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Pencil,
  Plus,
  Target,
  UserCheck,
} from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LinkButton } from '@/components/ui/link-button'
import { StatCard } from '@/components/ui/stat-card'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { ITEM_ANALYSIS_SOURCES } from '@/shared/constants/item-analysis'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type { CalendarHolidayMarkerDto } from '@/shared/types/calendar'
import type { TeacherDashboardDataDto } from '@/shared/types/dashboard'
import {
  formatDashboardDateLong,
  formatDashboardDateTimeShort,
  formatMetricNumber,
} from '../utils/dashboard-format'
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
        <StatCard
          label="Jadwal Hari Ini"
          value={data.todaySchedules.length}
          description="sesi mengajar terjadwal"
          icon={CalendarClock}
          iconTone="primary"
        />

        <StatCard
          label="Jurnal Hari Ini"
          value={`${filledTodayCount}/${data.todaySchedules.length}`}
          description="sesi sudah dicatat jurnalnya"
          icon={BookOpenText}
          iconTone="success"
        />

        <StatCard
          label="Rata-rata Kehadiran"
          value={formatMetricNumber(data.averageAttendancePercentage, '%')}
          description={`dari ${data.totalAssignments} kelas & mapel diampu`}
          icon={ClipboardCheck}
          iconTone="info"
        />

        <StatCard
          label="Progres Materi"
          value={formatMetricNumber(data.averageMaterialProgressPercentage, '%')}
          description={
            <>
              {data.configuredTargetCount}/{data.totalAssignments} kelas punya target
              {isHomeroomTeacher && data.homeroomClasses.length > 0
                ? ` · Wali ${data.homeroomClasses.map((c) => c.name).join(', ')}`
                : ''}
            </>
          }
          icon={Target}
          iconTone="info"
        />
      </div>

      {/* Konten utama: Jadwal Hari Ini + Grafik Kehadiran */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card as="section" padding="md" className="xl:col-span-5">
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
        </Card>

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

      {/* Ringkasan Tugas Online Terbit & Jumlah Pengumpulan Siswa */}
      <Card as="section" padding="md">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-base-content">
                <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
                Tugas Online Terbit
              </h2>
              <Badge variant="primary" size="sm">
                {data.onlineAssignments.totalPublished} Terbit
              </Badge>
              {data.onlineAssignments.totalPendingGradingAttempts > 0 ? (
                <Badge variant="warning" size="sm">
                  {data.onlineAssignments.totalPendingGradingAttempts} Menunggu Nilai
                </Badge>
              ) : null}
            </div>
            <p className="text-xs text-base-content/70 sm:text-sm">
              Total pengumpulan masuk:{' '}
              <strong className="text-base-content tabular-nums">
                {data.onlineAssignments.totalSubmittedAttempts}
              </strong>
              {' · '}Draft:{' '}
              <strong className="text-base-content tabular-nums">
                {data.onlineAssignments.totalDraft}
              </strong>
              {' · '}Pantau progres pengumpulan siswa dan lanjutkan penilaian atau analisis butir
              soal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LinkButton to="/tugas" variant="outline" size="xs" icon={FileCheck2}>
              Kelola Tugas
            </LinkButton>
            <LinkButton
              to="/analisis-soal"
              search={{ source: ITEM_ANALYSIS_SOURCES.ONLINE_ASSIGNMENT }}
              variant="ghost"
              size="xs"
              icon={BarChart3}
              className="text-primary"
            >
              Analisis Soal
            </LinkButton>
          </div>
        </div>

        {data.onlineAssignments.publishedAssignments.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title="Belum ada tugas online terbit"
            description="Buat dan terbitkan tugas online untuk kelas yang Anda ampu agar progres pengumpulan siswa tampil di sini."
            action={
              <LinkButton to="/tugas" variant="primary" size="sm" icon={Plus}>
                Buat Tugas Online
              </LinkButton>
            }
          />
        ) : (
          <ul className="space-y-3">
            {data.onlineAssignments.publishedAssignments.map((task) => {
              const submissionPercent =
                task.totalStudents > 0
                  ? Math.min(100, Math.round((task.submittedCount / task.totalStudents) * 100))
                  : 0
              return (
                <li
                  key={task.id}
                  className="flex flex-col gap-3 rounded-field border border-base-300 bg-base-200/40 p-3.5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral" size="xs">
                        Kelas {task.className}
                      </Badge>
                      {task.pendingGradingCount > 0 ? (
                        <Badge variant="warning" size="xs">
                          {task.pendingGradingCount} Menunggu Nilai
                        </Badge>
                      ) : null}
                      {task.resultPublished ? (
                        <Badge variant="success" size="xs" icon={CheckCircle2}>
                          Hasil Terbit
                        </Badge>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-xs text-base-content/65 tabular-nums">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {task.dueAt
                          ? `Tenggat: ${formatDashboardDateTimeShort(task.dueAt)}`
                          : 'Tanpa tenggat'}
                      </span>
                    </div>

                    <p className="truncate text-sm font-semibold text-base-content">{task.title}</p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-base-content/70">
                      <SubjectLabel
                        code={task.subjectCode}
                        name={task.subjectName}
                        truncate
                        nameClassName="font-medium text-base-content/85"
                      />

                      <div className="flex items-center gap-2 tabular-nums">
                        <span>
                          Mengumpulkan:{' '}
                          <strong className="text-base-content">
                            {task.submittedCount}/{task.totalStudents}
                          </strong>{' '}
                          siswa ({submissionPercent}%)
                        </span>
                        <progress
                          className="progress progress-primary hidden h-1.5 w-20 sm:inline-block"
                          value={submissionPercent}
                          max={100}
                          aria-label={`Progres pengumpulan ${task.title}`}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <LinkButton
                      to="/tugas/$tugasId/pengerjaan"
                      params={{ tugasId: task.id }}
                      variant={task.pendingGradingCount > 0 ? 'primary' : 'outline'}
                      size="xs"
                      icon={FileCheck2}
                    >
                      {task.pendingGradingCount > 0 ? 'Nilai Pengerjaan' : 'Lihat Pengerjaan'}
                    </LinkButton>
                    <LinkButton
                      to="/analisis-soal"
                      search={{
                        source: ITEM_ANALYSIS_SOURCES.ONLINE_ASSIGNMENT,
                        onlineAssignmentId: task.id,
                      }}
                      variant="ghost"
                      size="xs"
                      icon={BarChart3}
                    >
                      Analisis
                    </LinkButton>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {/* Grafik Progres Ketercapaian Materi Semester Ini */}
      <MaterialProgressChartCard
        items={data.materialProgress}
        averagePercentage={data.averageMaterialProgressPercentage}
        configuredTargetCount={data.configuredTargetCount}
        laggingAssignmentCount={data.laggingAssignmentCount}
        onOpenTargetModal={() => setTargetModalOpen(true)}
      />

      {isHomeroomTeacher && data.homeroomClasses.length > 0 ? (
        <Card
          padding="sm"
          className="flex flex-wrap items-center justify-between gap-3 text-sm"
        >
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
        </Card>
      ) : null}

      <MaterialTargetModal
        open={targetModalOpen}
        assignments={data.materialProgress}
        onClose={() => setTargetModalOpen(false)}
      />
    </div>
  )
}
