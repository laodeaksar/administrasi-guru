import { createFileRoute } from '@tanstack/react-router'
import { SubjectsView } from '@/features/master-data/components/subjects-view'
import { subjectsQueryOptions } from '@/features/master-data/queries/master-data-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { type SubjectSearchParams, subjectSearchSchema } from '@/shared/schemas/master-data'

// Daftar Mata Pelajaran (/data-dasar/mata-pelajaran): Admin (kelola) dan Kepala Sekolah (hanya baca)
export const Route = createFileRoute('/_app/data-dasar/mata-pelajaran')({
  validateSearch: subjectSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, subjectsQueryOptions(deps)),
  component: SubjectsRoute,
})

function SubjectsRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: SubjectSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <SubjectsView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
