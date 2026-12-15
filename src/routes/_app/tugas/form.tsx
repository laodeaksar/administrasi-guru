import { createFileRoute } from '@tanstack/react-router'
import { AssignmentFormView } from '@/features/assignment/components/assignment-form-view'
import {
  assignmentDetailQueryOptions,
  assignmentOptionsQueryOptions,
} from '@/features/assignment/queries/assignment-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQueries } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { onlineAssignmentFormSearchSchema } from '@/shared/schemas/assignment'
import { isUuid } from '@/shared/utils/uuid'

// Formulir buat / ubah Tugas Online (/tugas/form) — khusus Guru
export const Route = createFileRoute('/_app/tugas/form')({
  validateSearch: onlineAssignmentFormSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.TEACHER])
  },
  loaderDeps: ({ search }) => ({ id: search.id }),
  loader: ({ context, deps }) => {
    const queries: Array<any> = [assignmentOptionsQueryOptions()]
    if (deps.id && isUuid(deps.id)) {
      queries.push(assignmentDetailQueryOptions(deps.id))
    }
    return preloadRouteQueries(context.queryClient, queries)
  },
  component: AssignmentFormRoute,
})

function AssignmentFormRoute() {
  const searchState = Route.useSearch()
  return <AssignmentFormView searchState={searchState} />
}
