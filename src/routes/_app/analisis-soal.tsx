import { createFileRoute } from '@tanstack/react-router'
import { ItemAnalysisView } from '@/features/item-analysis/components/item-analysis-view'
import {
  assessmentItemAnalysisQueryOptions,
  itemAnalysisOptionsQueryOptions,
  onlineAssignmentItemAnalysisQueryOptions,
} from '@/features/item-analysis/queries/item-analysis-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { preloadRouteQuery } from '@/lib/route-loader'
import { ITEM_ANALYSIS_SOURCES } from '@/shared/constants/item-analysis'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type ItemAnalysisSearchParams,
  itemAnalysisSearchSchema,
} from '@/shared/schemas/item-analysis'
import { isUuid } from '@/shared/utils/uuid'

// Halaman Analisis Butir Soal, Remedial & Pengayaan (/analisis-soal)
// Akses: Guru (kelola asesmen & analisis tugas miliknya), Kepala Sekolah & Admin (baca-saja). Siswa ditolak.
export const Route = createFileRoute('/_app/analisis-soal')({
  validateSearch: itemAnalysisSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [
      USER_ROLES.TEACHER,
      USER_ROLES.HEADMASTER,
      USER_ROLES.ADMIN,
    ])
  },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => {
    // Di browser, prefetch di latar belakang agar perpindahan halaman langsung menampilkan skeleton loading
    if (typeof window !== 'undefined') {
      preloadRouteQuery(context.queryClient, itemAnalysisOptionsQueryOptions())
      if (
        deps.source === ITEM_ANALYSIS_SOURCES.ONLINE_ASSIGNMENT &&
        deps.onlineAssignmentId &&
        isUuid(deps.onlineAssignmentId)
      ) {
        preloadRouteQuery(
          context.queryClient,
          onlineAssignmentItemAnalysisQueryOptions(deps.onlineAssignmentId),
        )
      } else if (deps.assessmentId && isUuid(deps.assessmentId)) {
        preloadRouteQuery(
          context.queryClient,
          assessmentItemAnalysisQueryOptions(deps.assessmentId),
        )
      }
      return
    }

    return (async () => {
      const options = await context.queryClient.ensureQueryData(itemAnalysisOptionsQueryOptions())

      if (deps.source === ITEM_ANALYSIS_SOURCES.ONLINE_ASSIGNMENT) {
        const targetOnlineAssignmentId =
          deps.onlineAssignmentId && isUuid(deps.onlineAssignmentId)
            ? deps.onlineAssignmentId
            : options.onlineAssignments[0]?.id

        if (targetOnlineAssignmentId) {
          try {
            await context.queryClient.ensureQueryData(
              onlineAssignmentItemAnalysisQueryOptions(targetOnlineAssignmentId),
            )
          } catch {
            // Biarkan komponen menangani pesan error jika ID tugas di URL bukan milik guru atau tidak ditemukan
          }
        }
        return
      }

      const targetAssessmentId =
        deps.assessmentId && isUuid(deps.assessmentId)
          ? deps.assessmentId
          : options.assessments[0]?.id

      if (targetAssessmentId) {
        try {
          await context.queryClient.ensureQueryData(
            assessmentItemAnalysisQueryOptions(targetAssessmentId),
          )
        } catch {
          // Biarkan komponen menangani pesan error jika ID asesmen di URL bukan milik guru atau tidak ditemukan
        }
      }
    })()
  },
  component: ItemAnalysisRoute,
})

function ItemAnalysisRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleSearchStateChange = (next: ItemAnalysisSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <ItemAnalysisView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
    />
  )
}
