import { createFileRoute } from '@tanstack/react-router'
import { SubjectAssignmentsView } from '@/features/master-data/components/subject-assignments-view'
import {
  masterDataOptionsQueryOptions,
  subjectAssignmentsQueryOptions,
} from '@/features/master-data/queries/master-data-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQueries } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type SubjectAssignmentSearchParams,
  subjectAssignmentSearchSchema,
} from '@/shared/schemas/master-data'

// Penugasan Mengajar (/data-dasar/penugasan-mengajar): Admin (kelola) dan Kepala Sekolah (hanya baca)
export const Route = createFileRoute('/_app/data-dasar/penugasan-mengajar')({
  validateSearch: subjectAssignmentSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQueries(context.queryClient, [
      subjectAssignmentsQueryOptions(deps),
      masterDataOptionsQueryOptions(),
    ]),
  component: SubjectAssignmentsRoute,
})

function SubjectAssignmentsRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: SubjectAssignmentSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <SubjectAssignmentsView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
