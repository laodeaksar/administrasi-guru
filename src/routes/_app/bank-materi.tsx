import { createFileRoute } from '@tanstack/react-router'
import { MaterialsView } from '@/features/material/components/materials-view'
import {
  materialOptionsQueryOptions,
  teachingMaterialsQueryOptions,
} from '@/features/material/queries/material-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQueries } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type TeachingMaterialSearchParams,
  teachingMaterialSearchSchema,
} from '@/shared/schemas/material'

// Halaman Bank Materi Ajar (/bank-materi):
// Guru dapat melihat seluruh materi & mengelola miliknya; Kepala Sekolah dan Siswa hanya baca; Admin diarahkan ke /tanpa-akses.
export const Route = createFileRoute('/_app/bank-materi')({
  validateSearch: teachingMaterialSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [
      USER_ROLES.TEACHER,
      USER_ROLES.HEADMASTER,
      USER_ROLES.STUDENT,
    ])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQueries(context.queryClient, [
      teachingMaterialsQueryOptions(deps),
      materialOptionsQueryOptions(),
    ]),
  component: BankMateriRoute,
})

function BankMateriRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: TeachingMaterialSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <MaterialsView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
