import { useNavigate } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  GraduationCap,
  KeyRound,
  Play,
  UserCheck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LinkButton } from '@/components/ui/link-button'
import { StatCard } from '@/components/ui/stat-card'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { openChangePasswordModal } from '@/features/auth/lib/change-password-modal-store'
import type { StudentDashboardDataDto } from '@/shared/types/dashboard'
import {
  formatDashboardDateTimeShort,
  formatMetricNumber,
} from '../utils/dashboard-format'

export interface StudentDashboardProps {
  data: StudentDashboardDataDto | undefined
}

// Tampilan Dasbor sederhana untuk Siswa: profil singkat, tugas belum dikerjakan, ringkasan kehadiran & nilai pribadi, dan pintasan cepat
export function StudentDashboard({ data }: StudentDashboardProps) {
  const navigate = useNavigate()

  if (!data) {
    return (
      <EmptyState
        icon={GraduationCap}
        title="Profil siswa belum terhubung"
        description="Akun Anda belum terhubung ke data siswa sekolah. Hubungi Admin sekolah untuk memeriksa NISN dan data keanggotaan kelas Anda."
      />
    )
  }

  const tasks = data.onlineAssignments

  return (
    <div className="space-y-6">
      {/* Kartu Profil Singkat Siswa */}
      <Card as="section" padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-box bg-primary/10 text-primary">
              <GraduationCap className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-base-content">{data.studentName}</h2>
              <p className="text-sm text-base-content/70 tabular-nums">NISN {data.nisn}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data.className ? (
              <Badge variant="primary" size="md" icon={UserCheck}>
                Kelas {data.className}
              </Badge>
            ) : (
              <Badge variant="warning" size="md">
                Belum Ditempatkan di Kelas
              </Badge>
            )}
          </div>
        </div>
      </Card>

      {/* Ringkasan Tugas, Kehadiran & Nilai Pribadi */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          as="section"
          size="md"
          label="Tugas Belum Selesai"
          value={tasks.pendingCount}
          valueTone={tasks.nearDeadlineCount > 0 ? 'warning' : 'default'}
          icon={FileCheck2}
          iconTone={tasks.nearDeadlineCount > 0 ? 'warning' : 'primary'}
          description={
            <span className="tabular-nums">
              {tasks.nearDeadlineCount > 0
                ? `${tasks.nearDeadlineCount} tugas mendekati tenggat · ${tasks.submittedCount} sudah dikumpulkan`
                : tasks.totalPublished > 0
                  ? `${tasks.submittedCount} dari ${tasks.totalPublished} tugas sudah dikumpulkan`
                  : 'Belum ada tugas online untuk kelas Anda.'}
            </span>
          }
        />

        <StatCard
          as="section"
          size="md"
          label="Kehadiran Semester Ini"
          value={formatMetricNumber(data.attendancePercentage, '%')}
          icon={ClipboardCheck}
          iconTone="primary"
          description={
            <span className="tabular-nums">
              {data.totalAttendanceMeetings > 0
                ? `Hadir ${data.presentCount} · Sakit ${data.sickCount} · Izin ${data.excusedCount} · Alpa ${data.absentCount} (${data.totalAttendanceMeetings} pertemuan)`
                : 'Belum ada catatan presensi pada semester aktif.'}
            </span>
          }
        />

        <StatCard
          as="section"
          size="md"
          label="Rata-rata Nilai Akhir"
          value={formatMetricNumber(data.averageFinalScore)}
          icon={Award}
          iconTone="info"
          description={
            <span className="tabular-nums">
              {data.gradedSubjectCount > 0
                ? `${data.gradedSubjectCount} dari ${data.totalSubjectCount} mata pelajaran sudah memiliki nilai`
                : 'Belum ada nilai akhir yang masuk pada semester aktif.'}
            </span>
          }
        />
      </div>

      {/* Daftar Tugas Online Belum Dikerjakan & Mendekati Tenggat */}
      <Card as="section" padding="md">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-base-content">
                <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
                Tugas yang Belum Dikerjakan
              </h3>
              {tasks.nearDeadlineCount > 0 ? (
                <Badge variant="warning" size="xs" icon={AlertTriangle}>
                  {tasks.nearDeadlineCount} Mendekati Tenggat
                </Badge>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-base-content/70 sm:text-sm">
              Diurutkan dari tenggat paling dekat agar Anda tidak terlambat mengumpulkan tugas.
            </p>
          </div>

          <Button
            variant="ghost"
            size="xs"
            trailingIcon={ArrowRight}
            onClick={() => void navigate({ to: '/tugas-saya' })}
            className="text-primary"
          >
            Semua Tugas Saya
          </Button>
        </div>

        {tasks.upcomingAssignments.length === 0 ? (
          <EmptyState
            icon={tasks.totalPublished > 0 ? CheckCircle2 : FileCheck2}
            title={
              tasks.totalPublished > 0
                ? 'Semua tugas aktif sudah selesai'
                : 'Belum ada tugas online aktif'
            }
            description={
              tasks.totalPublished > 0
                ? 'Tidak ada tugas yang belum dikerjakan saat ini. Anda dapat melihat status penilaian atau riwayat tugas di halaman Tugas Saya.'
                : 'Belum ada tugas online yang diterbitkan guru untuk kelas Anda pada semester aktif.'
            }
            action={
              <LinkButton to="/tugas-saya" variant="outline" size="sm" icon={FileCheck2}>
                Buka Tugas Saya
              </LinkButton>
            }
          />
        ) : (
          <ul className="space-y-3">
            {tasks.upcomingAssignments.map((task) => (
              <li
                key={task.id}
                className="flex flex-col gap-3 rounded-field border border-base-300 bg-base-200/40 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {task.isNearDeadline ? (
                      <Badge variant="warning" size="xs" icon={AlertTriangle}>
                        Mendekati Tenggat
                      </Badge>
                    ) : task.isNotOpenYet ? (
                      <Badge variant="neutral" size="xs" icon={Clock}>
                        Belum Dibuka
                      </Badge>
                    ) : task.attemptStatus === 'sedang_dikerjakan' ? (
                      <Badge variant="info" size="xs">
                        Sedang Dikerjakan
                      </Badge>
                    ) : (
                      <Badge variant="neutral" size="xs">
                        Belum Mulai
                      </Badge>
                    )}

                    <span className="inline-flex items-center gap-1 text-xs text-base-content/70 tabular-nums">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {task.dueAt
                        ? `Tenggat: ${formatDashboardDateTimeShort(task.dueAt)}`
                        : 'Tanpa tenggat'}
                    </span>
                  </div>

                  <p className="truncate text-sm font-semibold text-base-content">{task.title}</p>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-base-content/70">
                    <SubjectLabel
                      code={task.subjectCode}
                      name={task.subjectName}
                      truncate
                      nameClassName="font-medium text-base-content/85"
                    />
                    <span aria-hidden="true">·</span>
                    <span>{task.teacherName}</span>
                  </div>
                </div>

                <LinkButton
                  to="/tugas-saya/$tugasId"
                  params={{ tugasId: task.id }}
                  variant={
                    task.isNotOpenYet
                      ? 'outline'
                      : task.isNearDeadline
                        ? 'primary'
                        : 'outline'
                  }
                  size="sm"
                  icon={Play}
                  className="shrink-0"
                >
                  {task.isNotOpenYet
                    ? 'Lihat Info'
                    : task.attemptStatus === 'sedang_dikerjakan'
                      ? 'Lanjutkan'
                      : 'Kerjakan'}
                </LinkButton>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Pintasan Cepat Siswa */}
      <Card as="section" padding="md">
        <h3 className="text-base font-semibold text-base-content">Pintasan Cepat</h3>
        <p className="mt-0.5 text-sm text-base-content/70">
          Buka daftar tugas, rincian presensi, nilai mata pelajaran, atau perbarui kata sandi akun
          Anda.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => void navigate({ to: '/tugas-saya' })}
            className="group flex items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/40 p-4 text-left transition-colors hover:border-primary/40 hover:bg-base-200/80"
          >
            <div className="flex items-center gap-3">
              <FileCheck2 className="h-5 w-5 text-primary" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-base-content">Tugas Saya</p>
                <p className="text-xs text-base-content/65">Kerjakan &amp; pantau hasil tugas</p>
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 text-base-content/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => void navigate({ to: '/presensi' })}
            className="group flex items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/40 p-4 text-left transition-colors hover:border-primary/40 hover:bg-base-200/80"
          >
            <div className="flex items-center gap-3">
              <ClipboardCheck className="h-5 w-5 text-primary" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-base-content">Rekap Presensi</p>
                <p className="text-xs text-base-content/65">Kehadiran per bulan &amp; semester</p>
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 text-base-content/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => void navigate({ to: '/nilai' })}
            className="group flex items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/40 p-4 text-left transition-colors hover:border-primary/40 hover:bg-base-200/80"
          >
            <div className="flex items-center gap-3">
              <Award className="h-5 w-5 text-info" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-base-content">Nilai Saya</p>
                <p className="text-xs text-base-content/65">Asesmen &amp; rekap nilai berbobot</p>
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 text-base-content/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={openChangePasswordModal}
            className="group flex items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/40 p-4 text-left transition-colors hover:border-primary/40 hover:bg-base-200/80"
          >
            <div className="flex items-center gap-3">
              <KeyRound className="h-5 w-5 text-secondary" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-base-content">Ganti Kata Sandi</p>
                <p className="text-xs text-base-content/65">Jaga keamanan akun Anda</p>
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 text-base-content/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </button>
        </div>
      </Card>
    </div>
  )
}
