import { useContext } from 'react'
import { ConfirmContext, type ConfirmOptions } from '@/components/feedback/confirm-dialog'

// Hook untuk menampilkan dialog konfirmasi standar sebelum menghapus atau melakukan aksi penting
export function useConfirm(): (options: ConfirmOptions) => Promise<boolean> {
  const context = useContext(ConfirmContext)
  if (!context) {
    throw new Error('useConfirm harus dipakai di dalam ConfirmProvider')
  }
  return context.confirm
}
