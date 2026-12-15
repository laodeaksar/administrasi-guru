import { createFileRoute } from '@tanstack/react-router'
import { AuditLogView } from '@/features/audit-log/components/audit-log-view'
import { auditLogsQueryOptions } from '@/features/audit-log/queries/audit-log-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import { type AuditLogSearchParams, auditLogSearchSchema } from '@/shared/schemas/audit-log'

// Halaman Log Audit Keamanan (/pengaturan/log-audit): baca-saja khusus Admin & Kepala Sekolah
export const Route = createFileRoute('/_app/pengaturan/log-audit')({
  validateSearch: auditLogSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, auditLogsQueryOptions(deps)),
  component: AuditLogRoute,
})

function AuditLogRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: AuditLogSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <AuditLogView
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
