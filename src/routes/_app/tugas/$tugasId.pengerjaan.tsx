import { createFileRoute } from '@tanstack/react-router'
import { AssignmentSubmissionsView } from '@/features/assignment/components/assignment-submissions-view'
import { assignmentSubmissionsQueryOptions } from '@/features/assignment/queries/assignment-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type AssignmentSubmissionsSearchParams,
  assignmentSubmissionsSearchSchema,
} from '@/shared/schemas/assignment'

// Halaman Daftar Pengerjaan & Penilaian Tugas (/tugas/$tugasId/pengerjaan):
// Guru pengampu (nilai & terbitkan), Wali Kelas / Kepala Sekolah / Admin (baca-saja)
export const Route = createFileRoute('/_app/tugas/$tugasId/pengerjaan')({
  validateSearch: assignmentSubmissionsSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.TEACHER, USER_ROLES.HEADMASTER, USER_ROLES.ADMIN])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, params, deps }) =>
    preloadRouteQuery(
      context.queryClient,
      assignmentSubmissionsQueryOptions(params.tugasId, deps),
    ),
  component: AssignmentSubmissionsRoute,
})

function AssignmentSubmissionsRoute() {
  const { session } = Route.useRouteContext()
  const { tugasId } = Route.useParams()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: AssignmentSubmissionsSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <AssignmentSubmissionsView
      assignmentId={tugasId}
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
