import { createFileRoute } from '@tanstack/react-router'
import { ItemAnalysisView } from '@/features/item-analysis/components/item-analysis-view'
import {
  assessmentItemAnalysisQueryOptions,
  itemAnalysisOptionsQueryOptions,
} from '@/features/item-analysis/queries/item-analysis-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type ItemAnalysisSearchParams,
  itemAnalysisSearchSchema,
} from '@/shared/schemas/item-analysis'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Halaman Analisis Butir Soal, Remedial & Pengayaan (/analisis-soal)
// Akses: Guru (kelola asesmen miliknya), Kepala Sekolah & Admin (baca-saja). Siswa ditolak.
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
  loader: async ({ context, deps }) => {
    const options = await context.queryClient.ensureQueryData(itemAnalysisOptionsQueryOptions())
    const targetAssessmentId =
      deps.assessmentId && UUID_REGEX.test(deps.assessmentId)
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
