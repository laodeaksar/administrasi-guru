import { createFileRoute } from '@tanstack/react-router'
import { GradingSettingsForm } from '@/features/settings/components/grading-settings-form'
import { schoolSettingsQueryOptions } from '@/features/settings/queries/settings-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { USER_ROLES } from '@/shared/constants/roles'
import { settingsRedirectSearchSchema } from '@/shared/schemas/settings'

// Pengaturan Penilaian (/pengaturan/penilaian): khusus Admin
export const Route = createFileRoute('/_app/pengaturan/penilaian')({
  validateSearch: settingsRedirectSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN])
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(schoolSettingsQueryOptions()),
  component: GradingSettingsRoute,
})

function GradingSettingsRoute() {
  const { redirect: returnTo } = Route.useSearch()
  return <GradingSettingsForm returnTo={returnTo} />
}
