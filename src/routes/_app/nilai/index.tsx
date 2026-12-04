import { createFileRoute } from '@tanstack/react-router'
import { GradesView } from '@/features/assessment/components/grades-view'
import { gradesOverviewQueryOptions } from '@/features/assessment/queries/assessment-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { USER_ROLES } from '@/shared/constants/roles'
import { type GradePageSearchParams, gradePageSearchSchema } from '@/shared/schemas/assessment'

// Halaman Penilaian (/nilai): Guru (kelola milik sendiri), Siswa (lihat milik sendiri), Admin & Kepala Sekolah (lihat semua)
export const Route = createFileRoute('/_app/nilai/')({
  validateSearch: gradePageSearchSchema,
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
    context.queryClient.ensureQueryData(gradesOverviewQueryOptions(deps)),
  component: GradesIndexRoute,
})

function GradesIndexRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: GradePageSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <GradesView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
