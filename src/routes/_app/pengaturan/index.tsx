import { createFileRoute } from '@tanstack/react-router'
import { SettingsMenu } from '@/features/settings/components/settings-menu'

// Menu Pengaturan (/pengaturan): hanya menampilkan item sesuai peran pengguna aktif
export const Route = createFileRoute('/_app/pengaturan/')({
  component: SettingsIndexRoute,
})

function SettingsIndexRoute() {
  const { session } = Route.useRouteContext()
  return <SettingsMenu user={session.user} />
}
