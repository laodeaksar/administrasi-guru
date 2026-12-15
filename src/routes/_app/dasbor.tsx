import { createFileRoute } from '@tanstack/react-router'
import { DashboardView } from '@/features/dashboard/components/dashboard-view'
import { dashboardQueryOptions } from '@/features/dashboard/queries/dashboard-queries'
import { preloadRouteQuery } from '@/lib/route-loader'
import { type DashboardSearchParams, dashboardSearchSchema } from '@/shared/schemas/dashboard'

// Halaman Dasbor (/dasbor): tampilan ringkas dan terarah sesuai peran pengguna
export const Route = createFileRoute('/_app/dasbor')({
  validateSearch: dashboardSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => {
    if (context.session.user.mustChangePassword) {
      return null
    }
    return preloadRouteQuery(context.queryClient, dashboardQueryOptions(deps))
  },
  component: DashboardRoute,
})

function DashboardRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: DashboardSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <DashboardView
      user={session.user}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
