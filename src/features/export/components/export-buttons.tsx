import { FileSpreadsheet, FileText } from 'lucide-react'
import { useState } from 'react'
import { HeaderButton } from '@/components/ui/header-button'
import { useToast } from '@/components/ui/toast'
import { getErrorMessage } from '@/lib/api-error'
import type { ExportFormat } from '@/shared/schemas/export'
import type { ExportDownloadResult } from '../queries/export-queries'

export interface ExportButtonsProps {
  onExport: (format: ExportFormat) => Promise<ExportDownloadResult>
  disabled?: boolean
}

// Pasangan tombol aksi standar (HeaderButton) untuk mengekspor data yang sedang ditampilkan ke PDF dan Excel
export function ExportButtons({ onExport, disabled = false }: ExportButtonsProps) {
  const toast = useToast()
  const [activeFormat, setActiveFormat] = useState<ExportFormat | null>(null)

  const handleClick = async (format: ExportFormat) => {
    if (disabled || activeFormat !== null) return
    setActiveFormat(format)
    try {
      const result = await onExport(format)
      const label = format === 'pdf' ? 'PDF' : 'Excel'
      toast.success(`Berkas ${label} (${result.filename}) berhasil diunduh.`, 'Ekspor Berhasil')
    } catch (error) {
      toast.error(
        getErrorMessage(error, 'Laporan gagal diekspor. Pastikan pengaturan dan hak akses sudah sesuai.'),
        'Gagal Ekspor',
      )
    } finally {
      setActiveFormat(null)
    }
  }

  return (
    <>
      <HeaderButton
        variant="outline"
        icon={FileText}
        loading={activeFormat === 'pdf'}
        disabled={disabled || activeFormat !== null}
        onClick={() => void handleClick('pdf')}
      >
        Ekspor PDF
      </HeaderButton>
      <HeaderButton
        variant="outline"
        icon={FileSpreadsheet}
        loading={activeFormat === 'excel'}
        disabled={disabled || activeFormat !== null}
        onClick={() => void handleClick('excel')}
      >
        Ekspor Excel
      </HeaderButton>
    </>
  )
}
