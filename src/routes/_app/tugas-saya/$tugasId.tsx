import { createFileRoute } from '@tanstack/react-router'
import { StudentAssignmentWorkView } from '@/features/assignment/components/student-assignment-work-view'
import { studentAssignmentWorkspaceQueryOptions } from '@/features/assignment/queries/student-assignment-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { studentAssignmentWorkSearchSchema } from '@/shared/schemas/assignment'
import { isUuid } from '@/shared/utils/uuid'

// Halaman Mengerjakan Tugas Siswa (/tugas-saya/$tugasId) — khusus Siswa
export const Route = createFileRoute('/_app/tugas-saya/$tugasId')({
  validateSearch: studentAssignmentWorkSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.STUDENT])
  },
  loader: ({ context, params }) => {
    if (!isUuid(params.tugasId)) return null
    return preloadRouteQuery(
      context.queryClient,
      studentAssignmentWorkspaceQueryOptions(params.tugasId),
    )?.catch(() => null)
  },
  component: StudentAssignmentWorkRoute,
})

function StudentAssignmentWorkRoute() {
  const { tugasId } = Route.useParams()
  const { redirect: returnTo } = Route.useSearch()

  return <StudentAssignmentWorkView assignmentId={tugasId} returnTo={returnTo} />
}
