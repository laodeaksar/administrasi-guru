import { createFileRoute } from '@tanstack/react-router'
import { AttitudeNotesView } from '@/features/attitude/components/attitude-notes-view'
import {
  attitudeNotesQueryOptions,
  attitudeOptionsQueryOptions,
} from '@/features/attitude/queries/attitude-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQueries } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type AttitudeNoteSearchParams,
  attitudeNoteSearchSchema,
} from '@/shared/schemas/attitude'

// Halaman Catatan Sikap & Konseling (/catatan-sikap):
// Hanya dapat diakses oleh Guru (termasuk Wali Kelas) dan Kepala Sekolah. Admin & Siswa diarahkan ke /tanpa-akses.
export const Route = createFileRoute('/_app/catatan-sikap')({
  validateSearch: attitudeNoteSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.TEACHER, USER_ROLES.HEADMASTER])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQueries(context.queryClient, [
      attitudeNotesQueryOptions(deps),
      attitudeOptionsQueryOptions(),
    ]),
  component: AttitudeNotesRoute,
})

function AttitudeNotesRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: AttitudeNoteSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <AttitudeNotesView
      role={session.user.role}
      isHomeroomTeacher={session.user.isHomeroomTeacher}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
