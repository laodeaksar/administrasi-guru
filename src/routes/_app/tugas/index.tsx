import { createFileRoute } from '@tanstack/react-router'
import { AssignmentsView } from '@/features/assignment/components/assignments-view'
import {
  assignmentOptionsQueryOptions,
  assignmentsListQueryOptions,
} from '@/features/assignment/queries/assignment-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQueries } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type OnlineAssignmentSearchParams,
  onlineAssignmentSearchSchema,
} from '@/shared/schemas/assignment'

// Tugas Online (/tugas): Guru (kelola milik sendiri + baca-saja kelas perwalian), Kepala Sekolah & Admin (pantau baca-saja)
export const Route = createFileRoute('/_app/tugas/')({
  validateSearch: onlineAssignmentSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [
      USER_ROLES.TEACHER,
      USER_ROLES.HEADMASTER,
      USER_ROLES.ADMIN,
    ])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQueries(context.queryClient, [
      assignmentOptionsQueryOptions(),
      assignmentsListQueryOptions(deps),
    ]),
  component: AssignmentsRoute,
})

function AssignmentsRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: OnlineAssignmentSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <AssignmentsView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
