import { createFileRoute } from '@tanstack/react-router'
import { TeachingDocumentFormView } from '@/features/teaching-document/components/teaching-document-form-view'
import {
  teachingDocumentDetailQueryOptions,
  teachingDocumentOptionsQueryOptions,
} from '@/features/teaching-document/queries/teaching-document-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type TeachingDocumentFormSearchParams,
  teachingDocumentFormSearchSchema,
} from '@/shared/schemas/teaching-document'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Form buat / ubah Perangkat Ajar (/perangkat-ajar/form) — khusus Guru
export const Route = createFileRoute('/_app/perangkat-ajar/form')({
  validateSearch: teachingDocumentFormSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.TEACHER])
  },
  loaderDeps: ({ search }) => ({ id: search.id }),
  loader: ({ context, deps }) => {
    const tasks: Array<Promise<unknown>> = [
      context.queryClient.ensureQueryData(teachingDocumentOptionsQueryOptions()),
    ]
    if (deps.id && UUID_REGEX.test(deps.id)) {
      tasks.push(context.queryClient.ensureQueryData(teachingDocumentDetailQueryOptions(deps.id)))
    }
    return Promise.all(tasks)
  },
  component: TeachingDocumentFormRoute,
})

function TeachingDocumentFormRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: TeachingDocumentFormSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <TeachingDocumentFormView
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
