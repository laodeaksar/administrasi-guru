import { createFileRoute } from '@tanstack/react-router'
import { AttendanceRecapView } from '@/features/attendance/components/attendance-recap-view'
import { attendanceRecapQueryOptions } from '@/features/attendance/queries/attendance-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type AttendanceRecapSearchParams,
  attendanceRecapSearchSchema,
} from '@/shared/schemas/attendance'

// Rekap Presensi (/presensi): Siswa (milik sendiri), Guru/Wali Kelas (sesuai penugasan/perwalian), Admin & Kepala Sekolah (semua, baca saja)
export const Route = createFileRoute('/_app/presensi')({
  validateSearch: attendanceRecapSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [
      USER_ROLES.ADMIN,
      USER_ROLES.HEADMASTER,
      USER_ROLES.TEACHER,
      USER_ROLES.STUDENT,
    ])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(attendanceRecapQueryOptions(deps)),
  component: AttendanceRecapRoute,
})

function AttendanceRecapRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: AttendanceRecapSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <AttendanceRecapView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
