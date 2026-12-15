import { createFileRoute } from '@tanstack/react-router'
import { UploadSettingsForm } from '@/features/settings/components/upload-settings-form'
import { schoolSettingsQueryOptions } from '@/features/settings/queries/settings-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { settingsRedirectSearchSchema } from '@/shared/schemas/settings'

// Pengaturan Unggah File (/pengaturan/unggah-file): khusus Admin
export const Route = createFileRoute('/_app/pengaturan/unggah-file')({
  validateSearch: settingsRedirectSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN])
  },
  loader: ({ context }) => preloadRouteQuery(context.queryClient, schoolSettingsQueryOptions()),
  component: UploadSettingsRoute,
})

function UploadSettingsRoute() {
  const { redirect: returnTo } = Route.useSearch()
  return <UploadSettingsForm returnTo={returnTo} />
}
