import {
  AlertCircle,
  Calendar,
  ClipboardList,
  FileText,
  Pencil,
  RefreshCw,
  Users,
} from 'lucide-react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { useTeachingJournalDetailQuery } from '@/features/journal/queries/journal-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  ATTENDANCE_STATUS_LABELS,
  type AttendanceStatus,
  STUDENT_GENDER_LABELS,
} from '@/shared/constants/academic'
import type { TeachingJournalDetailDto } from '@/shared/types/journal'
import { formatIndonesianDate } from '../utils/date-format'

export interface JournalDetailModalProps {
  journalId: string | null
  open: boolean
  onClose: () => void
  canEdit?: boolean
  onEdit?: (journal: TeachingJournalDetailDto) => void
}

const ATTENDANCE_BADGE_VARIANT: Record<AttendanceStatus, BadgeVariant> = {
  hadir: 'success',
  sakit: 'warning',
  izin: 'info',
  alpa: 'error',
}

// Modal ringkas untuk membaca detail lengkap satu jurnal mengajar dan daftar presensi siswanya
export function JournalDetailModal({
  journalId,
  open,
  onClose,
  canEdit = false,
  onEdit,
}: JournalDetailModalProps) {
  const { data, isLoading, isError, error, refetch } = useTeachingJournalDetailQuery(
    open ? journalId : null,
  )

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={data ? `Jurnal Pertemuan ke-${data.meetingNumber}` : 'Detail Jurnal Mengajar'}
      description={
        data
          ? `${data.className} · ${data.subjectName} (${data.subjectCode})`
          : 'Rincian materi pembelajaran dan presensi siswa.'
      }
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Tutup
          </Button>
          {canEdit && data && onEdit ? (
            <Button variant="primary" size="sm" icon={Pencil} onClick={() => onEdit(data)}>
              Ubah Jurnal
            </Button>
          ) : null}
        </>
      }
    >
      {isLoading ? (
        <LoadingState variant="form" rows={4} label="Memuat detail jurnal mengajar..." />
      ) : isError || !data ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat detail jurnal"
          description={getErrorMessage(error, 'Data jurnal tidak dapat diambil.')}
          action={
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => void refetch()}>
              Coba Lagi
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Ringkasan jadwal & pengajar */}
          <div className="grid grid-cols-1 gap-3 rounded-field border border-base-300 bg-base-200/50 p-3.5 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-base-content/65">Tanggal Pertemuan</p>
              <p className="mt-0.5 flex items-center gap-1.5 font-medium text-base-content">
                <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>{formatIndonesianDate(data.date)}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-base-content/65">Guru Pengampu</p>
              <p className="mt-0.5 font-medium text-base-content">{data.teacherName}</p>
            </div>
            {data.teachingDocumentTitle ? (
              <div className="sm:col-span-2">
                <p className="text-xs text-base-content/65">Modul Ajar Terkait</p>
                <p className="mt-0.5 flex items-center gap-1.5 font-medium text-base-content">
                  <FileText className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{data.teachingDocumentTitle}</span>
                </p>
              </div>
            ) : null}
          </div>

          {/* Isi catatan jurnal */}
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wide text-base-content/65 uppercase">
                Materi yang Diajarkan
              </p>
              <p className="whitespace-pre-wrap rounded-field border border-base-300 bg-base-100 p-3 text-sm leading-relaxed text-base-content">
                {data.topic}
              </p>
            </div>

            {data.incidentNotes ? (
              <div className="space-y-1">
                <p className="text-xs font-semibold tracking-wide text-base-content/65 uppercase">
                  Catatan Kejadian
                </p>
                <p className="whitespace-pre-wrap rounded-field border border-base-300 bg-base-100 p-3 text-sm leading-relaxed text-base-content">
                  {data.incidentNotes}
                </p>
              </div>
            ) : null}

            {data.reflection ? (
              <div className="space-y-1">
                <p className="text-xs font-semibold tracking-wide text-base-content/65 uppercase">
                  Refleksi Pembelajaran
                </p>
                <p className="whitespace-pre-wrap rounded-field border border-base-300 bg-base-100 p-3 text-sm leading-relaxed text-base-content">
                  {data.reflection}
                </p>
              </div>
            ) : null}
          </div>

          {/* Ringkasan dan daftar presensi siswa */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-base-content">
                <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Presensi Siswa ({data.attendanceSummary.total} siswa)</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="success" size="sm">
                  Hadir: {data.attendanceSummary.present}
                </Badge>
                <Badge variant="warning" size="sm">
                  Sakit: {data.attendanceSummary.sick}
                </Badge>
                <Badge variant="info" size="sm">
                  Izin: {data.attendanceSummary.excused}
                </Badge>
                <Badge variant="error" size="sm">
                  Alpa: {data.attendanceSummary.absent}
                </Badge>
              </div>
            </div>

            {data.attendances.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Belum ada presensi siswa"
                description="Belum ada catatan presensi siswa pada pertemuan ini."
              />
            ) : (
              <div className="overflow-hidden rounded-field border border-base-300">
                <div className="max-h-72 overflow-y-auto">
                  <table className="table table-sm w-full">
                    <thead className="sticky top-0 bg-base-200 text-xs text-base-content/75">
                      <tr>
                        <th>Siswa</th>
                        <th className="w-24 text-center">Status</th>
                        <th>Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-base-300 text-sm">
                      {data.attendances.map((row) => (
                        <tr key={row.studentId} className="border-base-300">
                          <td>
                            <p className="font-medium text-base-content">{row.studentName}</p>
                            <p className="text-xs text-base-content/60 tabular-nums">
                              NISN {row.nisn} · {STUDENT_GENDER_LABELS[row.gender]}
                            </p>
                          </td>
                          <td className="text-center">
                            <Badge variant={ATTENDANCE_BADGE_VARIANT[row.status]} size="sm">
                              {ATTENDANCE_STATUS_LABELS[row.status]}
                            </Badge>
                          </td>
                          <td className="text-xs text-base-content/75">
                            {row.notes || <span className="text-base-content/40">—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
