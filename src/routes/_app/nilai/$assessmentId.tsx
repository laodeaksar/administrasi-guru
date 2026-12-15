import { createFileRoute } from '@tanstack/react-router'
import { AssessmentScoresView } from '@/features/assessment/components/assessment-scores-view'
import { assessmentDetailQueryOptions } from '@/features/assessment/queries/assessment-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { assessmentScorePageSearchSchema } from '@/shared/schemas/assessment'

// Halaman Input / Detail Nilai Asesmen (/nilai/$assessmentId): Guru (ubah milik sendiri), Admin & Kepala Sekolah (baca saja)
export const Route = createFileRoute('/_app/nilai/$assessmentId')({
  validateSearch: assessmentScorePageSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER])
  },
  loader: ({ context, params }) =>
    preloadRouteQuery(context.queryClient, assessmentDetailQueryOptions(params.assessmentId)),
  component: AssessmentScoresRoute,
})

function AssessmentScoresRoute() {
  const { assessmentId } = Route.useParams()
  const { redirect: returnTo } = Route.useSearch()

  return <AssessmentScoresView assessmentId={assessmentId} returnTo={returnTo} />
}
