import { createFileRoute } from '@tanstack/react-router'
import { StudentAssignmentsView } from '@/features/assignment/components/student-assignments-view'
import { studentAssignmentsListQueryOptions } from '@/features/assignment/queries/student-assignment-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type StudentAssignmentSearchParams,
  studentAssignmentSearchSchema,
} from '@/shared/schemas/assignment'

// Daftar Tugas Saya (/tugas-saya) — khusus Siswa (hanya tugas terbit untuk kelasnya)
export const Route = createFileRoute('/_app/tugas-saya/')({
  validateSearch: studentAssignmentSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.STUDENT])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, studentAssignmentsListQueryOptions(deps)),
  component: StudentAssignmentsRoute,
})

function StudentAssignmentsRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: StudentAssignmentSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <StudentAssignmentsView
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
