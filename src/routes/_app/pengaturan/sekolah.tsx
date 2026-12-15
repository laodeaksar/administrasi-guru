import { createFileRoute } from '@tanstack/react-router'
import { SchoolSettingsForm } from '@/features/settings/components/school-settings-form'
import { schoolSettingsQueryOptions } from '@/features/settings/queries/settings-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { settingsRedirectSearchSchema } from '@/shared/schemas/settings'

// Identitas Sekolah (/pengaturan/sekolah): khusus Admin
export const Route = createFileRoute('/_app/pengaturan/sekolah')({
  validateSearch: settingsRedirectSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN])
  },
  loader: ({ context }) => preloadRouteQuery(context.queryClient, schoolSettingsQueryOptions()),
  component: SchoolSettingsRoute,
})

function SchoolSettingsRoute() {
  const { redirect: returnTo } = Route.useSearch()
  return <SchoolSettingsForm returnTo={returnTo} />
}
