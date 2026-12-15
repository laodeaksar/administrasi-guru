import { createFileRoute } from '@tanstack/react-router'
import { ExportButtons } from '@/features/export/components/export-buttons'
import { useExportSupervisionMutation } from '@/features/export/queries/export-queries'
import { SupervisionView } from '@/features/supervision/components/supervision-view'
import { supervisionOverviewQueryOptions } from '@/features/supervision/queries/supervision-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type SupervisionSearchParams,
  supervisionSearchSchema,
} from '@/shared/schemas/supervision'

// Halaman Supervisi Digital (/supervisi)
// Akses: Kepala Sekolah (penuh: pantau kelengkapan, setujui/kembalikan perangkat ajar, ekspor) & Admin (baca-saja + ekspor).
// Guru dan Siswa ditolak.
export const Route = createFileRoute('/_app/supervisi')({
  validateSearch: supervisionSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.HEADMASTER, USER_ROLES.ADMIN])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    preloadRouteQuery(context.queryClient, supervisionOverviewQueryOptions(deps)),
  component: SupervisionRoute,
})

function SupervisionRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()
  const exportMutation = useExportSupervisionMutation()

  const handleSearchStateChange = (next: SupervisionSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <SupervisionView
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
      headerActions={
        <ExportButtons
          onExport={(format) =>
            exportMutation.mutateAsync({
              tab: searchState.tab,
              period: searchState.period,
              month: searchState.month,
              completenessStatus: searchState.completenessStatus,
              documentStatus: searchState.documentStatus,
              documentType: searchState.documentType,
              teacherId: searchState.teacherId,
              search: searchState.search,
              sortBy: searchState.sortBy,
              sortDir: searchState.sortDir,
              format,
            })
          }
        />
      }
    />
  )
}
