import { createFileRoute } from '@tanstack/react-router'
import { AssessmentCategoriesView } from '@/features/assessment/components/assessment-categories-view'
import { assessmentCategoriesQueryOptions } from '@/features/assessment/queries/assessment-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type AssessmentCategorySearchParams,
  assessmentCategorySearchSchema,
} from '@/shared/schemas/assessment'

// Pengaturan Kategori & Bobot Penilaian (/pengaturan/kategori-penilaian): khusus Guru & Wali Kelas
export const Route = createFileRoute('/_app/pengaturan/kategori-penilaian')({
  validateSearch: assessmentCategorySearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.TEACHER])
  },
  loaderDeps: ({ search }) => ({ assignmentId: search.assignmentId }),
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, assessmentCategoriesQueryOptions(deps.assignmentId)),
  component: AssessmentCategoriesRoute,
})

function AssessmentCategoriesRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: AssessmentCategorySearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <AssessmentCategoriesView
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
