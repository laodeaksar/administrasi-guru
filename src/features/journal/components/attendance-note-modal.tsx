import { useForm } from '@tanstack/react-form'
import { MessageSquareText, Save } from 'lucide-react'
import { useId } from 'react'
import { z } from 'zod'
import { SubmitButton, TextareaField } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { ATTENDANCE_STATUS_LABELS, ATTENDANCE_STATUSES } from '@/shared/constants/academic'

export type NoteEligibleAttendanceStatus =
  | typeof ATTENDANCE_STATUSES.SICK
  | typeof ATTENDANCE_STATUSES.EXCUSED

export interface AttendanceNoteTarget {
  studentId: string
  studentName: string
  nisn: string
  status: NoteEligibleAttendanceStatus
  notes: string
}

export interface AttendanceNoteModalProps {
  target: AttendanceNoteTarget | null
  onSave: (studentId: string, notes: string) => void
  onClose: () => void
}

const attendanceNoteFormSchema = z.object({
  notes: z.string().trim().max(250, 'Keterangan maksimal 250 karakter'),
})

// Modal opsional untuk mencatat atau mengubah keterangan siswa berstatus Sakit atau Izin pada form presensi
export function AttendanceNoteModal({ target, onSave, onClose }: AttendanceNoteModalProps) {
  if (!target) {
    return null
  }

  return (
    <AttendanceNoteModalDialog
      key={`${target.studentId}-${target.status}`}
      target={target}
      onSave={onSave}
      onClose={onClose}
    />
  )
}

function AttendanceNoteModalDialog({
  target,
  onSave,
  onClose,
}: {
  target: AttendanceNoteTarget
  onSave: (studentId: string, notes: string) => void
  onClose: () => void
}) {
  const formId = useId()
  const isSick = target.status === ATTENDANCE_STATUSES.SICK

  const form = useForm({
    defaultValues: {
      notes: target.notes,
    },
    validators: {
      onSubmit: ({ value }) => {
        const parsed = attendanceNoteFormSchema.safeParse(value)
        if (!parsed.success) {
          return {
            fields: {
              notes: parsed.error.issues[0]?.message ?? 'Keterangan maksimal 250 karakter',
            },
          }
        }
        return undefined
      },
    },
    onSubmit: ({ value }) => {
      onSave(target.studentId, value.notes.trim())
      onClose()
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={isSick ? 'Keterangan Siswa Sakit' : 'Keterangan Siswa Izin'}
      description={`${target.studentName} · NISN ${target.nisn}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Batal
          </Button>
          <SubmitButton form={formId} icon={Save}>
            Simpan Keterangan
          </SubmitButton>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit()
        }}
        className="space-y-4"
        noValidate
      >
        <div className="flex items-center gap-2 rounded-field border border-base-300 bg-base-200/40 px-3 py-2 text-xs text-base-content/80">
          <Badge variant={isSick ? 'warning' : 'info'} size="sm">
            {ATTENDANCE_STATUS_LABELS[target.status]}
          </Badge>
          <span className="inline-flex items-center gap-1.5">
            <MessageSquareText className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>Keterangan bersifat opsional dan boleh dikosongkan.</span>
          </span>
        </div>

        <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
          {(hasSubmitted) => (
            <form.Field name="notes">
              {(field) => (
                <TextareaField
                  field={field}
                  label="Keterangan (opsional)"
                  rows={3}
                  maxLength={250}
                  placeholder={
                    isSick
                      ? 'Contoh: Demam sejak kemarin, surat keterangan dokter menyusul...'
                      : 'Contoh: Keperluan keluarga, sudah menghubungi wali kelas...'
                  }
                  helperText={`${field.state.value.length}/250 karakter. Kosongkan lalu klik Simpan jika tidak ada catatan tambahan.`}
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>
          )}
        </form.Subscribe>
      </form>
    </Modal>
  )
}
