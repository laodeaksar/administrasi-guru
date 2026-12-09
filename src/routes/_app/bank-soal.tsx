import { createFileRoute } from '@tanstack/react-router'
import { ExportButtons } from '@/features/export/components/export-buttons'
import { useExportBlueprintMutation } from '@/features/export/queries/export-queries'
import { QuestionBankView } from '@/features/question-bank/components/question-bank-view'
import {
  questionBankOptionsQueryOptions,
  questionBlueprintsQueryOptions,
  questionItemsQueryOptions,
} from '@/features/question-bank/queries/question-bank-queries'
import { assertRouteRoles } from '@/lib/route-guards'
import { QUESTION_BANK_TABS } from '@/shared/constants/question-bank'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type QuestionBankSearchParams,
  questionBankSearchSchema,
} from '@/shared/schemas/question-bank'

// Halaman Bank Soal & Kisi-Kisi (/bank-soal): khusus Guru (kelola milik sendiri) dan Kepala Sekolah (baca-saja). Siswa & Admin ditolak.
export const Route = createFileRoute('/_app/bank-soal')({
  validateSearch: questionBankSearchSchema,
  beforeLoad: ({ context }) => {
    assertRouteRoles(context.session, [USER_ROLES.TEACHER, USER_ROLES.HEADMASTER])
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(questionBankOptionsQueryOptions()),
      deps.tab === QUESTION_BANK_TABS.BLUEPRINTS
        ? context.queryClient.ensureQueryData(questionBlueprintsQueryOptions(deps))
        : context.queryClient.ensureQueryData(questionItemsQueryOptions(deps)),
    ])
  },
  component: QuestionBankRoute,
})

function QuestionBankRoute() {
  const { session } = Route.useRouteContext()
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()
  const exportBlueprintMutation = useExportBlueprintMutation()

  const handleSearchStateChange = (next: QuestionBankSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  return (
    <QuestionBankView
      role={session.user.role}
      searchState={searchState}
      onSearchStateChange={handleSearchStateChange}
      renderBlueprintExport={(blueprintId) => (
        <ExportButtons
          onExport={(format) =>
            exportBlueprintMutation.mutateAsync({
              blueprintId,
              format,
            })
          }
        />
      )}
    />
  )
}
