import { createFileRoute } from '@tanstack/react-router'
import { JournalFormView } from '@/features/journal/components/journal-form-view'
import { journalOptionsQueryOptions } from '@/features/journal/queries/journal-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { type JournalFormSearchParams, journalFormSearchSchema } from '@/shared/schemas/journal'

// Form catat / ubah Jurnal Mengajar + Presensi Siswa (/jurnal-mengajar/catat) — khusus Guru
export const Route = createFileRoute('/_app/jurnal-mengajar/catat')({
  validateSearch: journalFormSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.TEACHER])
  },
  loader: ({ context }) => preloadRouteQuery(context.queryClient, journalOptionsQueryOptions()),
  component: TeachingJournalFormRoute,
})

function TeachingJournalFormRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: JournalFormSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <JournalFormView
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
