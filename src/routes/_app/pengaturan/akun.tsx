import { createFileRoute } from '@tanstack/react-router'
import { AccountSettingsView } from '@/features/settings/components/account-settings-view'

// Pengaturan Akun (/pengaturan/akun): dapat diakses oleh semua peran yang sudah login
export const Route = createFileRoute('/_app/pengaturan/akun')({
  component: AccountSettingsRoute,
})

function AccountSettingsRoute() {
  const { session } = Route.useRouteContext()
  return <AccountSettingsView user={session.user} />
}
