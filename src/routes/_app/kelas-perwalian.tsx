import { createFileRoute, redirect } from '@tanstack/react-router'
import { HomeroomClassView } from '@/features/assessment/components/homeroom-class-view'
import { homeroomClassQueryOptions } from '@/features/assessment/queries/assessment-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type HomeroomClassSearchParams,
  homeroomClassSearchSchema,
} from '@/shared/schemas/assessment'

// Kelas Perwalian (/kelas-perwalian): khusus Guru yang menjadi Wali Kelas (ditentukan dari tabel kelas), hanya membaca
export const Route = createFileRoute('/_app/kelas-perwalian')({
  validateSearch: homeroomClassSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.TEACHER])
    if (!context.session?.user.isHomeroomTeacher) {
      throw redirect({ to: '/tanpa-akses' })
    }
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, homeroomClassQueryOptions(deps)),
  component: HomeroomClassRoute,
})

function HomeroomClassRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: HomeroomClassSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <HomeroomClassView
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
