import { AlertTriangle, Info, Trash2, type LucideIcon } from 'lucide-react'
import { createContext, type ReactNode, useCallback, useMemo, useRef, useState } from 'react'
import { Modal } from '@/components/ui/modal'
import type { ConfirmVariant } from '@/shared/types/common'

export interface ConfirmOptions {
  title: string
  description?: string
  variant?: ConfirmVariant
  confirmLabel?: string
  cancelLabel?: string
}

export interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

export const ConfirmContext = createContext<ConfirmContextValue | null>(null)

interface VariantStyle {
  icon: LucideIcon
  iconWrapperClass: string
  confirmButtonClass: string
  defaultConfirmLabel: string
}

const VARIANT_STYLES: Record<ConfirmVariant, VariantStyle> = {
  danger: {
    icon: Trash2,
    iconWrapperClass: 'bg-error/15 text-error',
    confirmButtonClass: 'btn-error',
    defaultConfirmLabel: 'Hapus',
  },
  warning: {
    icon: AlertTriangle,
    iconWrapperClass: 'bg-warning/20 text-warning',
    confirmButtonClass: 'btn-warning',
    defaultConfirmLabel: 'Lanjutkan',
  },
  info: {
    icon: Info,
    iconWrapperClass: 'bg-info/15 text-info',
    confirmButtonClass: 'btn-primary',
    defaultConfirmLabel: 'Ya, Lanjutkan',
  },
}

export interface ConfirmDialogProps {
  open: boolean
  options: ConfirmOptions | null
  onConfirm: () => void
  onCancel: () => void
}

// Dialog konfirmasi berbasis Modal yang selalu tampil di tengah layar (baik HP maupun desktop)
export function ConfirmDialog({ open, options, onConfirm, onCancel }: ConfirmDialogProps) {
  const variant = options?.variant ?? 'info'
  const style = VARIANT_STYLES[variant]
  const Icon = style.icon

  return (
    <Modal
      open={open}
      onClose={onCancel}
      alwaysCentered
      hideCloseButton
      closeOnBackdrop
      closeOnEscape
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-outline min-h-11 border-base-300 text-base-content hover:border-base-300 hover:bg-base-200 sm:min-h-10"
          >
            {options?.cancelLabel ?? 'Batal'}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`btn min-h-11 sm:min-h-10 ${style.confirmButtonClass}`}
          >
            {options?.confirmLabel ?? style.defaultConfirmLabel}
          </button>
        </>
      }
    >
      {options ? (
        <div className="flex flex-col items-center gap-3 py-2 text-center sm:flex-row sm:items-start sm:text-left">
          <div
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-box ${style.iconWrapperClass}`}
          >
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1.5">
            <h3 className="text-base font-semibold text-base-content sm:text-lg">
              {options.title}
            </h3>
            {options.description ? (
              <p className="text-sm leading-relaxed text-base-content/75">
                {options.description}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  )
}

// Penyedia dialog konfirmasi global yang dipakai bersama hook useConfirm
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolverRef = useRef<((confirmed: boolean) => void) | null>(null)

  const confirm = useCallback((nextOptions: ConfirmOptions): Promise<boolean> => {
    // Jika masih ada dialog sebelumnya yang belum selesai, tutup sebagai batal
    if (resolverRef.current) {
      resolverRef.current(false)
      resolverRef.current = null
    }

    setOptions(nextOptions)
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve
    })
  }, [])

  const handleClose = useCallback((confirmed: boolean) => {
    const resolve = resolverRef.current
    resolverRef.current = null
    setOptions(null)
    resolve?.(confirmed)
  }, [])

  const value = useMemo<ConfirmContextValue>(() => ({ confirm }), [confirm])

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={options !== null}
        options={options}
        onConfirm={() => handleClose(true)}
        onCancel={() => handleClose(false)}
      />
    </ConfirmContext.Provider>
  )
}
