import { createFileRoute } from '@tanstack/react-router'
import { ScheduleView } from '@/features/schedule/components/schedule-view'
import {
  scheduleOptionsQueryOptions,
  teachingSchedulesQueryOptions,
} from '@/features/schedule/queries/schedule-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQueries } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type TeachingScheduleSearchParams,
  teachingScheduleSearchSchema,
} from '@/shared/schemas/schedule'

// Jadwal Mengajar (/jadwal-mengajar): Admin (kelola), Guru (lihat jadwal sendiri), Kepala Sekolah (lihat semua)
export const Route = createFileRoute('/_app/jadwal-mengajar')({
  validateSearch: teachingScheduleSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQueries(context.queryClient, [
      teachingSchedulesQueryOptions(deps),
      scheduleOptionsQueryOptions(),
    ]),
  component: TeachingScheduleRoute,
})

function TeachingScheduleRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: TeachingScheduleSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <ScheduleView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
