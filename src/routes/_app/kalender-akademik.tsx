import { createFileRoute } from '@tanstack/react-router'
import { AcademicCalendarView } from '@/features/calendar/components/academic-calendar-view'
import { calendarOverviewQueryOptions } from '@/features/calendar/queries/calendar-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type CalendarViewSearchParams,
  calendarViewSearchSchema,
} from '@/shared/schemas/calendar'

// Halaman Kalender Akademik (/kalender-akademik): baca-saja untuk seluruh peran yang sudah login
export const Route = createFileRoute('/_app/kalender-akademik')({
  validateSearch: calendarViewSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [
      USER_ROLES.ADMIN,
      USER_ROLES.HEADMASTER,
      USER_ROLES.TEACHER,
      USER_ROLES.STUDENT,
    ])
  },
  loaderDeps: ({ search }) => ({
    academicYearId: search.academicYearId,
    type: search.type,
  }),
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, calendarOverviewQueryOptions(deps)),
  component: AcademicCalendarRoute,
})

function AcademicCalendarRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: CalendarViewSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <AcademicCalendarView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
