import { AlertTriangle, CheckCircle2, Info, X, XCircle, type LucideIcon } from 'lucide-react'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import type { ToastVariant } from '@/shared/types/common'
import { Button } from './button'

const emptySubscribe = () => () => {}

export interface ToastOptions {
  title?: string
  message: string
  variant?: ToastVariant
  duration?: number
}

interface ToastItem extends Required<Pick<ToastOptions, 'message' | 'variant' | 'duration'>> {
  id: string
  title?: string
}

export interface ToastContextValue {
  showToast: (options: ToastOptions) => string
  dismissToast: (id: string) => void
  success: (message: string, title?: string) => string
  error: (message: string, title?: string) => string
  warning: (message: string, title?: string) => string
  info: (message: string, title?: string) => string
}

const ToastContext = createContext<ToastContextValue | null>(null)

const VARIANT_CONFIG: Record<ToastVariant, { alertClass: string; icon: LucideIcon }> = {
  success: { alertClass: 'alert-success', icon: CheckCircle2 },
  error: { alertClass: 'alert-error', icon: XCircle },
  warning: { alertClass: 'alert-warning', icon: AlertTriangle },
  info: { alertClass: 'alert-info', icon: Info },
}

const DEFAULT_DURATION_MS = 4000
const MAX_VISIBLE_TOASTS = 4

// Penyedia notifikasi Toast global.
// Posisi: di HP tengah atas, di desktop pojok kanan atas, dengan z-50 agar selalu terlihat di atas Modal.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const showToast = useCallback(
    (options: ToastOptions): string => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      const duration = options.duration ?? DEFAULT_DURATION_MS
      const nextToast: ToastItem = {
        id,
        title: options.title,
        message: options.message,
        variant: options.variant ?? 'info',
        duration,
      }

      setToasts((prev) => [...prev.slice(-(MAX_VISIBLE_TOASTS - 1)), nextToast])

      if (duration > 0) {
        const timer = setTimeout(() => {
          dismissToast(id)
        }, duration)
        timersRef.current.set(id, timer)
      }

      return id
    },
    [dismissToast],
  )

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      dismissToast,
      success: (message, title) => showToast({ variant: 'success', message, title }),
      error: (message, title) => showToast({ variant: 'error', message, title }),
      warning: (message, title) => showToast({ variant: 'warning', message, title }),
      info: (message, title) => showToast({ variant: 'info', message, title }),
    }),
    [showToast, dismissToast],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      {mounted
        ? createPortal(
            <div
              className="pointer-events-none fixed top-4 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2 sm:left-auto sm:right-4 sm:w-96 sm:translate-x-0"
              role="region"
              aria-label="Notifikasi"
              aria-live="polite"
            >
              {toasts.map((toast) => {
                const { alertClass, icon: Icon } = VARIANT_CONFIG[toast.variant]
                return (
                  <div
                    key={toast.id}
                    role="status"
                    className={`alert pointer-events-auto animate-toast-enter flex items-start gap-3 border border-base-300/30 py-3 ${alertClass}`}
                  >
                    <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1 text-left">
                      {toast.title ? (
                        <p className="text-sm font-semibold leading-snug">{toast.title}</p>
                      ) : null}
                      <p className="text-sm leading-snug">{toast.message}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="xs"
                      shape="square"
                      icon={X}
                      onClick={() => dismissToast(toast.id)}
                      className="h-7 min-h-0! w-7 text-current hover:bg-base-content/10"
                      aria-label="Tutup notifikasi"
                    />
                  </div>
                )
              })}
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast harus dipakai di dalam ToastProvider')
  }
  return context
}
