import { createFileRoute } from '@tanstack/react-router'
import { UserManagementView } from '@/features/user-management/components/user-management-view'
import { managedUsersQueryOptions } from '@/features/user-management/queries/user-management-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type UserManagementSearchParams,
  userManagementSearchSchema,
} from '@/shared/schemas/user-management'

// Pengelolaan Akun Pengguna (/pengaturan/pengguna): khusus Admin
export const Route = createFileRoute('/_app/pengaturan/pengguna')({
  validateSearch: userManagementSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, managedUsersQueryOptions(deps)),
  component: UserManagementRoute,
})

function UserManagementRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: UserManagementSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <UserManagementView
      currentUserId={session.user.id}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
