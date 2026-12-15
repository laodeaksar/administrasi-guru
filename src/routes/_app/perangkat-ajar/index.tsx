import { createFileRoute } from '@tanstack/react-router'
import { TeachingDocumentsView } from '@/features/teaching-document/components/teaching-documents-view'
import {
  teachingDocumentOptionsQueryOptions,
  teachingDocumentsQueryOptions,
} from '@/features/teaching-document/queries/teaching-document-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQueries } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type TeachingDocumentSearchParams,
  teachingDocumentSearchSchema,
} from '@/shared/schemas/teaching-document'

// Perangkat Ajar (/perangkat-ajar): Guru (kelola milik sendiri) & Kepala Sekolah (review semua guru)
export const Route = createFileRoute('/_app/perangkat-ajar/')({
  validateSearch: teachingDocumentSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.TEACHER, USER_ROLES.HEADMASTER])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQueries(context.queryClient, [
      teachingDocumentsQueryOptions(deps),
      teachingDocumentOptionsQueryOptions(),
    ]),
  component: TeachingDocumentsRoute,
})

function TeachingDocumentsRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: TeachingDocumentSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <TeachingDocumentsView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
