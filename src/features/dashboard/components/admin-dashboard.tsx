import { useNavigate } from '@tanstack/react-router'
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  School,
  Settings,
  UserCog,
  Users,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { AdminDashboardDataDto } from '@/shared/types/dashboard'
import type { ActiveAcademicYearSummary } from '@/shared/types/master-data'

export interface AdminDashboardProps {
  data: AdminDashboardDataDto
  activeAcademicYear: ActiveAcademicYearSummary | null
}

// Tampilan Dasbor sederhana untuk Admin: ringkasan data dasar tahun ajaran aktif & pintasan pengelolaan
export function AdminDashboard({ data, activeAcademicYear }: AdminDashboardProps) {
  const navigate = useNavigate()

  const setupItems = [
    {
      label: 'Profil & Jenjang Sekolah',
      configured: data.schoolProfileConfigured,
      to: '/pengaturan/sekolah' as const,
    },
    {
      label: 'Tahun Ajaran Aktif',
      configured: Boolean(activeAcademicYear),
      to: '/pengaturan/tahun-ajaran' as const,
    },
    {
      label: 'Aturan Presensi (Sakit & Izin)',
      configured: data.attendanceRuleConfigured,
      to: '/pengaturan/presensi' as const,
    },
    {
      label: 'Aturan Penilaian & Remedial',
      configured: data.gradingRuleConfigured,
      to: '/pengaturan/penilaian' as const,
    },
  ]

  const shortcuts = [
    {
      title: 'Kelas',
      description: 'Kelola daftar kelas dan penunjukan wali kelas.',
      icon: School,
      to: '/data-dasar/kelas' as const,
    },
    {
      title: 'Siswa & Akun Siswa',
      description: 'Kelola data siswa, penempatan kelas, dan akun NISN.',
      icon: GraduationCap,
      to: '/data-dasar/siswa' as const,
    },
    {
      title: 'Mata Pelajaran',
      description: 'Atur daftar kode dan nama mata pelajaran sekolah.',
      icon: BookOpen,
      to: '/data-dasar/mata-pelajaran' as const,
    },
    {
      title: 'Penugasan Mengajar',
      description: 'Tetapkan guru pengampu mata pelajaran per kelas.',
      icon: ClipboardList,
      to: '/data-dasar/penugasan-mengajar' as const,
    },
    {
      title: 'Jadwal Mengajar',
      description: 'Atur hari dan jam mengajar tiap penugasan guru.',
      icon: CalendarClock,
      to: '/jadwal-mengajar' as const,
    },
    {
      title: 'Kelola Akun Pengguna',
      description: 'Buat akun Guru dan Kepala Sekolah serta reset sandi.',
      icon: UserCog,
      to: '/pengaturan/pengguna' as const,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Ringkasan jumlah data dasar pada tahun ajaran aktif */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Jumlah Kelas</span>
            <School className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {data.totalClasses}
          </p>
          <p className="mt-1 text-xs text-base-content/60">pada tahun ajaran aktif</p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Siswa Aktif</span>
            <GraduationCap className="h-4 w-4 text-success" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {data.activeStudents}
          </p>
          <p className="mt-1 text-xs text-base-content/60">terdaftar berstatus aktif</p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Guru Aktif</span>
            <Users className="h-4 w-4 text-info" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {data.activeTeachers}
          </p>
          <p className="mt-1 text-xs text-base-content/60">akun guru yang aktif</p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Penugasan Mengajar</span>
            <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {data.totalAssignments}
          </p>
          <p className="mt-1 text-xs text-base-content/60">pembagian kelas &amp; mapel</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Status Kesiapan Pengaturan Sekolah */}
        <section className="rounded-box border border-base-300 bg-base-100 p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-base-content">
                Kesiapan Pengaturan Sekolah
              </h2>
              <p className="mt-0.5 text-sm text-base-content/70">
                Pastikan seluruh pengaturan dasar telah diisi sebelum semester berjalan.
              </p>
            </div>
            <Settings className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          </div>

          <ul className="divide-y divide-base-300">
            {setupItems.map((item) => (
              <li key={item.label} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-base-content">{item.label}</p>
                  <div className="mt-1">
                    {item.configured ? (
                      <Badge variant="success" size="xs" icon={CheckCircle2}>
                        Sudah Diatur
                      </Badge>
                    ) : (
                      <Badge variant="warning" size="xs" icon={AlertCircle}>
                        Perlu Diisi
                      </Badge>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void navigate({ to: item.to })}
                  className="btn btn-ghost btn-xs min-h-8 shrink-0 gap-1 text-primary"
                >
                  <span>{item.configured ? 'Ubah' : 'Atur'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Pintasan Cepat Pengelolaan */}
        <section className="rounded-box border border-base-300 bg-base-100 p-5 lg:col-span-7">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-base-content">Pintasan Cepat Admin</h2>
            <p className="mt-0.5 text-sm text-base-content/70">
              Akses cepat ke menu pengelolaan data dasar, jadwal, dan akun sekolah.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {shortcuts.map((shortcut) => {
              const Icon = shortcut.icon
              return (
                <button
                  key={shortcut.to}
                  type="button"
                  onClick={() => void navigate({ to: shortcut.to })}
                  className="group flex items-start gap-3 rounded-field border border-base-300 bg-base-200/40 p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-base-200/80"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center justify-between gap-1 text-sm font-semibold text-base-content">
                      <span className="truncate">{shortcut.title}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-base-content/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-base-content/70">
                      {shortcut.description}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
