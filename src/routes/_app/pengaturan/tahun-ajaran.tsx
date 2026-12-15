import { createFileRoute } from '@tanstack/react-router'
import { AcademicYearsView } from '@/features/settings/components/academic-years-view'
import { academicYearsQueryOptions } from '@/features/settings/queries/settings-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type AcademicYearSearchParams,
  academicYearSearchSchema,
} from '@/shared/schemas/settings'

// Pengaturan Tahun Ajaran (/pengaturan/tahun-ajaran): khusus Admin
export const Route = createFileRoute('/_app/pengaturan/tahun-ajaran')({
  validateSearch: academicYearSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, academicYearsQueryOptions(deps)),
  component: AcademicYearsRoute,
})

function AcademicYearsRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: AcademicYearSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <AcademicYearsView
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
