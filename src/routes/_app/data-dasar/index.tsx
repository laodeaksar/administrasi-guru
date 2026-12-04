import { createFileRoute } from '@tanstack/react-router'
import { MasterDataMenu } from '@/features/master-data/components/master-data-menu'
import { masterDataOptionsQueryOptions } from '@/features/master-data/queries/master-data-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { USER_ROLES } from '@/shared/constants/roles'

// Menu Data Dasar (/data-dasar): Admin (kelola) dan Kepala Sekolah (hanya baca)
export const Route = createFileRoute('/_app/data-dasar/')({
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER])
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(masterDataOptionsQueryOptions()),
  component: MasterDataIndexRoute,
})

function MasterDataIndexRoute() {
  const { session } = Route.useRouteContext()
  return <MasterDataMenu role={session.user.role} />
}
