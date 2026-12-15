import { createFileRoute } from '@tanstack/react-router'
import { StudentsView } from '@/features/master-data/components/students-view'
import {
  masterDataOptionsQueryOptions,
  studentsQueryOptions,
} from '@/features/master-data/queries/master-data-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQueries } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { type StudentSearchParams, studentSearchSchema } from '@/shared/schemas/master-data'

// Daftar Siswa & Akun Siswa (/data-dasar/siswa): Admin (kelola) dan Kepala Sekolah (hanya baca)
export const Route = createFileRoute('/_app/data-dasar/siswa')({
  validateSearch: studentSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQueries(context.queryClient, [
      studentsQueryOptions(deps),
      masterDataOptionsQueryOptions(),
    ]),
  component: StudentsRoute,
})

function StudentsRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: StudentSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <StudentsView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
