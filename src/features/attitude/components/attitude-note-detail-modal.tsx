import { Calendar, GraduationCap, Pencil, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { formatDate } from '@/lib/format'
import type { AttitudeNoteDto } from '@/shared/types/attitude'
import { AttitudeCategoryBadge } from './cells/attitude-cells'

export interface AttitudeNoteDetailModalProps {
  note: AttitudeNoteDto | null
  open: boolean
  onClose: () => void
  onEdit: (note: AttitudeNoteDto) => void
}

// Modal baca-saja untuk melihat uraian lengkap catatan sikap & konseling siswa
export function AttitudeNoteDetailModal({
  note,
  open,
  onClose,
  onEdit,
}: AttitudeNoteDetailModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Detail Catatan Sikap"
      description={note ? `${note.studentName}${note.className ? ` · Kelas ${note.className}` : ''}` : undefined}
      size="md"
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} className="w-full sm:w-auto">
            Tutup
          </Button>
          {note?.canEdit ? (
            <Button
              variant="primary"
              icon={Pencil}
              onClick={() => {
                onClose()
                onEdit(note)
              }}
              className="w-full sm:w-auto"
            >
              Ubah Catatan
            </Button>
          ) : null}
        </div>
      }
    >
      {note ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-base-300 bg-base-200/40 p-3.5">
            <div className="flex items-center gap-2 text-sm text-base-content">
              <GraduationCap className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-semibold text-base-content">{note.studentName}</p>
                <p className="text-xs text-base-content/65 tabular-nums">
                  {note.className ? `Kelas ${note.className} · ` : ''}NISN {note.studentNisn}
                </p>
              </div>
            </div>
            <AttitudeCategoryBadge category={note.category} />
          </div>

          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-field border border-base-300 bg-base-100 p-3">
              <dt className="flex items-center gap-1.5 text-xs text-base-content/60">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tanggal Kejadian</span>
              </dt>
              <dd className="mt-1 font-medium text-base-content">
                {formatDate(note.date, 'full')}
              </dd>
            </div>

            <div className="rounded-field border border-base-300 bg-base-100 p-3">
              <dt className="flex items-center gap-1.5 text-xs text-base-content/60">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Guru Pencatat</span>
              </dt>
              <dd className="mt-1 font-medium text-base-content">{note.teacherName}</dd>
            </div>
          </dl>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-wide text-base-content/60 uppercase">
              Deskripsi Catatan
            </p>
            <div className="rounded-field border border-base-300 bg-base-100 p-3.5 text-sm leading-relaxed whitespace-pre-wrap text-base-content">
              {note.description}
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  )
}
