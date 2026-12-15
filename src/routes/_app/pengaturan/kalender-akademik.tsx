import { createFileRoute } from '@tanstack/react-router'
import { AdminCalendarView } from '@/features/calendar/components/admin-calendar-view'
import { adminCalendarQueryOptions } from '@/features/calendar/queries/calendar-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type AdminCalendarSearchParams,
  adminCalendarSearchSchema,
} from '@/shared/schemas/calendar'

// Pengaturan Kalender Akademik (/pengaturan/kalender-akademik): khusus Admin
export const Route = createFileRoute('/_app/pengaturan/kalender-akademik')({
  validateSearch: adminCalendarSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, adminCalendarQueryOptions(deps)),
  component: AdminCalendarRoute,
})

function AdminCalendarRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: AdminCalendarSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <AdminCalendarView
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
