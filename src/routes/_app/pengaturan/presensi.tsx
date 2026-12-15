import { createFileRoute } from '@tanstack/react-router'
import { AttendanceSettingsForm } from '@/features/settings/components/attendance-settings-form'
import { schoolSettingsQueryOptions } from '@/features/settings/queries/settings-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { settingsRedirectSearchSchema } from '@/shared/schemas/settings'

// Pengaturan Presensi (/pengaturan/presensi): khusus Admin
export const Route = createFileRoute('/_app/pengaturan/presensi')({
  validateSearch: settingsRedirectSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN])
  },
  loader: ({ context }) => preloadRouteQuery(context.queryClient, schoolSettingsQueryOptions()),
  component: AttendanceSettingsRoute,
})

function AttendanceSettingsRoute() {
  const { redirect: returnTo } = Route.useSearch()
  return <AttendanceSettingsForm returnTo={returnTo} />
}
