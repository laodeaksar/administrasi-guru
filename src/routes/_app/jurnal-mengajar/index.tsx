import { createFileRoute } from '@tanstack/react-router'
import { JournalsView } from '@/features/journal/components/journals-view'
import {
  journalOptionsQueryOptions,
  teachingJournalsQueryOptions,
} from '@/features/journal/queries/journal-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { USER_ROLES } from '@/shared/constants/roles'
import { type JournalSearchParams, journalSearchSchema } from '@/shared/schemas/journal'

// Jurnal Mengajar (/jurnal-mengajar): Guru (kelola milik sendiri), Admin & Kepala Sekolah (lihat semua)
export const Route = createFileRoute('/_app/jurnal-mengajar/')({
  validateSearch: journalSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(teachingJournalsQueryOptions(deps)),
      context.queryClient.ensureQueryData(journalOptionsQueryOptions()),
    ]),
  component: TeachingJournalsRoute,
})

function TeachingJournalsRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: JournalSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <JournalsView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
