import { useNavigate } from '@tanstack/react-router'
import {
  ArrowRight,
  Award,
  ClipboardCheck,
  GraduationCap,
  KeyRound,
  UserCheck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import type { StudentDashboardDataDto } from '@/shared/types/dashboard'
import { formatMetricNumber } from '../utils/dashboard-format'

export interface StudentDashboardProps {
  data: StudentDashboardDataDto | undefined
}

// Tampilan Dasbor sederhana untuk Siswa: profil singkat, ringkasan kehadiran & nilai pribadi, dan pintasan cepat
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

  return (
    <div className="space-y-6">
      {/* Kartu Profil Singkat Siswa */}
      <section className="rounded-box border border-base-300 bg-base-100 p-5">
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
      </section>

      {/* Ringkasan Kehadiran & Nilai Pribadi */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-box border border-base-300 bg-base-100 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-base-content/70">Kehadiran Semester Ini</h3>
            <ClipboardCheck className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-base-content">
            {formatMetricNumber(data.attendancePercentage, '%')}
          </p>
          <p className="mt-1 text-xs text-base-content/70 tabular-nums">
            {data.totalAttendanceMeetings > 0
              ? `Hadir ${data.presentCount} · Sakit ${data.sickCount} · Izin ${data.excusedCount} · Alpa ${data.absentCount} (${data.totalAttendanceMeetings} pertemuan)`
              : 'Belum ada catatan presensi pada semester aktif.'}
          </p>
        </section>

        <section className="rounded-box border border-base-300 bg-base-100 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-base-content/70">Rata-rata Nilai Akhir</h3>
            <Award className="h-5 w-5 text-info" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-base-content">
            {formatMetricNumber(data.averageFinalScore)}
          </p>
          <p className="mt-1 text-xs text-base-content/70 tabular-nums">
            {data.gradedSubjectCount > 0
              ? `${data.gradedSubjectCount} dari ${data.totalSubjectCount} mata pelajaran sudah memiliki nilai`
              : 'Belum ada nilai akhir yang masuk pada semester aktif.'}
          </p>
        </section>
      </div>

      {/* Pintasan Cepat Siswa */}
      <section className="rounded-box border border-base-300 bg-base-100 p-5">
        <h3 className="text-base font-semibold text-base-content">Pintasan Cepat</h3>
        <p className="mt-0.5 text-sm text-base-content/70">
          Lihat rincian presensi, nilai mata pelajaran, atau perbarui kata sandi akun Anda.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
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
            onClick={() =>
              void navigate({
                to: '/ganti-kata-sandi',
                search: { redirect: '/dasbor' },
              })
            }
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
      </section>
    </div>
  )
}
