import { PageHeader } from '@/components/ui/page-header'
import { useBackNavigation } from '@/hooks/use-back-navigation'
import type { OnlineAssignmentFormSearchParams } from '@/shared/schemas/assignment'
import { isUuid } from '@/shared/utils/uuid'
import { AssignmentFormModal } from './assignment-form-modal'

export interface AssignmentFormViewProps {
  searchState: OnlineAssignmentFormSearchParams
}

// Kompatibilitas tautan langsung /tugas/form: memakai ulang Modal bertahap (3 langkah) yang sama
export function AssignmentFormView({ searchState }: AssignmentFormViewProps) {
  const { goBack } = useBackNavigation({
    explicitReturnTo: searchState.redirect,
    fallbackTo: '/tugas',
  })

  const isEditMode = isUuid(searchState.id)

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEditMode ? 'Ubah Tugas Online' : 'Buat Tugas Online'}
        description="Formulir tugas dibuka dalam tampilan modal bertahap (3 langkah)."
        onBack={() => void goBack()}
        backLabel="Kembali ke Daftar Tugas"
      />

      <AssignmentFormModal
        open
        assignmentId={isEditMode ? (searchState.id ?? null) : null}
        defaultSubjectAssignmentId={searchState.subjectAssignmentId}
        onClose={() => void goBack()}
      />
    </div>
  )
}
