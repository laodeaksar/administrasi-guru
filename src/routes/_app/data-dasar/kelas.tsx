import { createFileRoute } from '@tanstack/react-router'
import { ClassesView } from '@/features/master-data/components/classes-view'
import {
  classesQueryOptions,
  masterDataOptionsQueryOptions,
} from '@/features/master-data/queries/master-data-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQueries } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { type ClassSearchParams, classSearchSchema } from '@/shared/schemas/master-data'

// Daftar Kelas (/data-dasar/kelas): Admin (kelola) dan Kepala Sekolah (hanya baca)
export const Route = createFileRoute('/_app/data-dasar/kelas')({
  validateSearch: classSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQueries(context.queryClient, [
      classesQueryOptions(deps),
      masterDataOptionsQueryOptions(),
    ]),
  component: ClassesRoute,
})

function ClassesRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: ClassSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <ClassesView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
