import { useNavigate } from '@tanstack/react-router'
import {
  AlertCircle,
  Calendar,
  KeyRound,
  Plus,
  RefreshCw,
  Settings,
  UserCheck,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useDashboardQuery } from '@/features/dashboard/queries/dashboard-queries'
import { getErrorMessage } from '@/lib/api-error'
import { USER_ROLES, USER_ROLE_LABELS } from '@/shared/constants/roles'
import type { DashboardSearchParams } from '@/shared/schemas/dashboard'
import type { AuthUser } from '@/shared/types/auth'
import { AdminDashboard } from './admin-dashboard'
import { HeadmasterDashboard } from './headmaster-dashboard'
import { StudentDashboard } from './student-dashboard'
import { TeacherDashboard } from './teacher-dashboard'

export interface DashboardViewProps {
  user: AuthUser
  searchState: DashboardSearchParams
  onSearchStateChange: (next: DashboardSearchParams) => void
}

// Halaman utama Dasbor (/dasbor) yang otomatis menyesuaikan isi dengan peran pengguna
export function DashboardView({ user, searchState, onSearchStateChange }: DashboardViewProps) {
  const navigate = useNavigate()
  const dashboardQuery = useDashboardQuery(searchState)

  const data = dashboardQuery.data
  const activeAcademicYear = data?.activeAcademicYear ?? null
  const roleLabel = USER_ROLE_LABELS[user.role]

  const subtitle = (() => {
    if (user.role === USER_ROLES.TEACHER) {
      return user.isHomeroomTeacher
        ? 'Pantau jadwal mengajar hari ini, grafik kehadiran kelas yang Anda ampu, dan kelas perwalian.'
        : 'Pantau jadwal mengajar hari ini dan grafik kehadiran kelas yang Anda ampu.'
    }
    if (user.role === USER_ROLES.HEADMASTER) {
      return 'Pantau kelengkapan jurnal, presensi, dan nilai seluruh guru serta grafik kehadiran sekolah.'
    }
    if (user.role === USER_ROLES.ADMIN) {
      return 'Ringkasan data dasar sekolah, kesiapan pengaturan, dan pintasan pengelolaan Kasiaar.'
    }
    return 'Ringkasan kehadiran dan nilai pribadi Anda pada semester aktif.'
  })()

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Dasbor · ${user.name}`}
        description={
          data?.schoolName
            ? `${data.schoolName}${data.educationLevel ? ` (${data.educationLevel})` : ''} — ${subtitle}`
            : subtitle
        }
        actions={
          <>
            <Badge variant="neutral" size="md">
              {roleLabel}
            </Badge>
            {user.isHomeroomTeacher ? (
              <Badge variant="info" size="md" icon={UserCheck}>
                Wali Kelas
              </Badge>
            ) : null}
            {activeAcademicYear ? (
              <Badge variant="primary" size="md" icon={Calendar}>
                {activeAcademicYear.name} · Semester{' '}
                {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
              </Badge>
            ) : null}

            {user.role === USER_ROLES.TEACHER && activeAcademicYear ? (
              <HeaderButton
                icon={Plus}
                onClick={() =>
                  void navigate({
                    to: '/jurnal-mengajar/catat',
                    search: {
                      assignmentId: '',
                      date: data?.todayDate ?? '',
                      journalId: '',
                      redirect: '/dasbor',
                    },
                  })
                }
              >
                Catat Jurnal &amp; Presensi
              </HeaderButton>
            ) : user.role === USER_ROLES.ADMIN ? (
              <HeaderButton
                variant="outline"
                icon={Settings}
                onClick={() => void navigate({ to: '/pengaturan' })}
              >
                Pengaturan
              </HeaderButton>
            ) : (
              <HeaderButton
                variant="outline"
                icon={KeyRound}
                onClick={() =>
                  void navigate({
                    to: '/ganti-kata-sandi',
                    search: { redirect: '/dasbor' },
                  })
                }
              >
                Ganti Kata Sandi
              </HeaderButton>
            )}
          </>
        }
      />

      {dashboardQuery.isLoading && !data ? (
        <LoadingState variant="card" rows={3} label="Memuat ringkasan dasbor..." />
      ) : dashboardQuery.isError || !data ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat dasbor"
          description={getErrorMessage(
            dashboardQuery.error,
            'Data dasbor belum dapat diambil dari server.',
          )}
          action={
            <button
              type="button"
              onClick={() => void dashboardQuery.refetch()}
              className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Coba Muat Ulang</span>
            </button>
          }
        />
      ) : user.role === USER_ROLES.ADMIN && data.admin ? (
        <AdminDashboard data={data.admin} activeAcademicYear={activeAcademicYear} />
      ) : user.role === USER_ROLES.STUDENT ? (
        <StudentDashboard data={data.student} />
      ) : !activeAcademicYear ? (
        <EmptyState
          icon={Calendar}
          title="Tahun ajaran aktif belum diatur"
          description="Admin sekolah belum mengaktifkan tahun ajaran berjalan sehingga jadwal dan grafik kehadiran belum dapat ditampilkan."
        />
      ) : user.role === USER_ROLES.TEACHER && data.teacher ? (
        <TeacherDashboard
          data={data.teacher}
          todayDate={data.todayDate}
          isHomeroomTeacher={data.isHomeroomTeacher}
          attendanceRule={data.attendanceRule}
        />
      ) : user.role === USER_ROLES.HEADMASTER && data.headmaster ? (
        <HeadmasterDashboard
          data={data.headmaster}
          searchState={searchState}
          onSearchStateChange={onSearchStateChange}
          activeMonth={data.month}
          attendanceRule={data.attendanceRule}
        />
      ) : (
        <EmptyState
          icon={AlertCircle}
          title="Data dasbor belum tersedia"
          description="Belum ada data yang dapat ditampilkan untuk akun Anda saat ini."
        />
      )}
    </div>
  )
}
