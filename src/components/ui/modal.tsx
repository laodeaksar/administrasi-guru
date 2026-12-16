import { X } from 'lucide-react'
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { lockBodyScroll } from '@/lib/scroll-lock'
import { Button } from './button'

const emptySubscribe = () => () => {}

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl'

export interface ModalProps {
  open: boolean
  onClose: () => void
  title?: string
  description?: string
  // Area tambahan tetap di bawah kepala modal (misalnya penunjuk langkah / stepper)
  headerExtra?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: ModalSize
  // Kunci opsional untuk menggulir ulang isi modal ke atas saat langkah/tab berubah
  scrollKey?: string | number
  // Jika true, modal selalu tampil di tengah (dipakai oleh ConfirmDialog)
  alwaysCentered?: boolean
  closeOnBackdrop?: boolean
  closeOnEscape?: boolean
  hideCloseButton?: boolean
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-2xl',
  '2xl': 'sm:max-w-4xl',
}

interface VisualViewportSnapshot {
  height: number | null
  offsetTop: number
  isKeyboardOpen: boolean
}

const SERVER_VIEWPORT_SNAPSHOT: VisualViewportSnapshot = {
  height: null,
  offsetTop: 0,
  isKeyboardOpen: false,
}

// Ambang penurunan tinggi layar (px) untuk mendeteksi keyboard virtual terbuka di iOS & Android
const KEYBOARD_HEIGHT_THRESHOLD = 120
// Ambang jarak usap ke bawah (px) dan kecepatan usap (px/ms) untuk menutup modal di layar HP
const SWIPE_DISMISS_DISTANCE = 85
const SWIPE_DISMISS_FAST_DISTANCE = 36
const SWIPE_DISMISS_VELOCITY = 0.45

let cachedViewportSnapshot: VisualViewportSnapshot = SERVER_VIEWPORT_SNAPSHOT
let viewportBaselineHeight = 0
let viewportLastWidth = 0

function computeViewportSnapshot(): VisualViewportSnapshot {
  if (typeof window === 'undefined') {
    return SERVER_VIEWPORT_SNAPSHOT
  }

  const vv = window.visualViewport
  const currentWidth = Math.round(vv ? vv.width : window.innerWidth)
  const currentHeight = Math.round(vv ? vv.height : window.innerHeight)
  const currentOffsetTop = Math.max(0, Math.round(vv ? vv.offsetTop : 0))

  // Reset patokan tinggi saat lebar layar berubah (misalnya HP diputar lanskap/potret)
  if (viewportLastWidth !== currentWidth || viewportBaselineHeight === 0) {
    viewportLastWidth = currentWidth
    viewportBaselineHeight = Math.max(window.innerHeight, currentHeight)
  } else if (currentHeight > viewportBaselineHeight) {
    viewportBaselineHeight = currentHeight
  }

  const layoutDiff = window.innerHeight - currentHeight
  const baselineDiff = viewportBaselineHeight - currentHeight
  const isKeyboardOpen =
    layoutDiff > KEYBOARD_HEIGHT_THRESHOLD || baselineDiff > KEYBOARD_HEIGHT_THRESHOLD

  if (
    cachedViewportSnapshot.height === currentHeight &&
    cachedViewportSnapshot.offsetTop === currentOffsetTop &&
    cachedViewportSnapshot.isKeyboardOpen === isKeyboardOpen
  ) {
    return cachedViewportSnapshot
  }

  cachedViewportSnapshot = {
    height: currentHeight,
    offsetTop: currentOffsetTop,
    isKeyboardOpen,
  }
  return cachedViewportSnapshot
}

function subscribeVisualViewport(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {}
  }

  // Segarkan patokan awal setiap kali modal dibuka
  const vv = window.visualViewport
  viewportLastWidth = Math.round(vv ? vv.width : window.innerWidth)
  viewportBaselineHeight = Math.max(window.innerHeight, Math.round(vv ? vv.height : window.innerHeight))
  computeViewportSnapshot()

  let rafId: number | null = null
  const handleViewportChange = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId)
    }
    rafId = window.requestAnimationFrame(() => {
      rafId = null
      callback()
    })
  }

  vv?.addEventListener('resize', handleViewportChange)
  vv?.addEventListener('scroll', handleViewportChange)
  window.addEventListener('resize', handleViewportChange)

  return () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId)
    }
    vv?.removeEventListener('resize', handleViewportChange)
    vv?.removeEventListener('scroll', handleViewportChange)
    window.removeEventListener('resize', handleViewportChange)
  }
}

// Komponen Modal: di HP muncul dari bawah layar dan otomatis mengikuti posisi keyboard virtual
// (iOS Safari & Android Chrome) serta mendukung usap ke bawah; di desktop muncul di tengah layar.
// Memakai portal z-40 agar Toast (z-50) selalu tampil terlihat di atas modal.
export function Modal(props: ModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  if (!props.open || !mounted) {
    return null
  }

  return <ModalDialogContent {...props} />
}

interface DragState {
  pointerId: number
  startY: number
  startTime: number
}

function ModalDialogContent({
  onClose,
  title,
  description,
  headerExtra,
  children,
  footer,
  size = 'md',
  scrollKey,
  alwaysCentered = false,
  closeOnBackdrop = true,
  closeOnEscape = true,
  hideCloseButton = false,
}: ModalProps) {
  const titleId = useId()
  const descriptionId = useId()
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const [dragOffsetY, setDragOffsetY] = useState(0)
  const [isDragging, setIsDragging] = useState(false)

  // Pantau ruang layar tampak agar tombol aksi (CTA) selalu tepat di atas keyboard virtual HP
  const viewport = useSyncExternalStore(
    subscribeVisualViewport,
    computeViewportSnapshot,
    () => SERVER_VIEWPORT_SNAPSHOT,
  )

  // Menutup modal saat tombol Escape ditekan dan mengunci scroll halaman belakang secara terpusat
  useEffect(() => {
    const unlockScroll = lockBodyScroll()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (closeOnEscape && event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      unlockScroll()
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [closeOnEscape, onClose])

  // Saat keyboard HP terbuka, pastikan kolom ketik yang sedang aktif tetap terlihat di atas kaki modal
  useEffect(() => {
    if (!viewport.isKeyboardOpen) return

    const timerId = window.setTimeout(() => {
      const activeElement = document.activeElement
      if (
        activeElement instanceof HTMLElement &&
        bodyRef.current?.contains(activeElement)
      ) {
        activeElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }
    }, 120)

    return () => {
      window.clearTimeout(timerId)
    }
  }, [viewport.isKeyboardOpen, viewport.height])

  // Gulir ulang area isi modal ke atas setiap kali scrollKey berubah (misalnya pindah langkah stepper)
  useEffect(() => {
    if (scrollKey === undefined) return
    bodyRef.current?.scrollTo({ top: 0 })
  }, [scrollKey])

  const handleDragStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (alwaysCentered) return
    // Gestur usap hanya aktif pada tampilan layar HP (< 640px)
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 640px)').matches) {
      return
    }
    // Abaikan sentuhan yang berasal dari tombol atau elemen interaktif di kepala modal
    if (
      event.target instanceof Element &&
      event.target.closest('button, a, input, textarea, select')
    ) {
      return
    }

    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startTime: performance.now(),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    setIsDragging(true)
  }

  const handleDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const activeDrag = dragRef.current
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) return

    const deltaY = Math.max(0, event.clientY - activeDrag.startY)
    setDragOffsetY(deltaY)
  }

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const activeDrag = dragRef.current
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) return

    const deltaY = Math.max(0, event.clientY - activeDrag.startY)
    const elapsedMs = Math.max(1, performance.now() - activeDrag.startTime)
    const velocity = deltaY / elapsedMs

    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }

    const shouldDismiss =
      !cancelled &&
      (deltaY >= SWIPE_DISMISS_DISTANCE ||
        (deltaY >= SWIPE_DISMISS_FAST_DISTANCE && velocity >= SWIPE_DISMISS_VELOCITY))

    setIsDragging(false)
    setDragOffsetY(0)

    if (shouldDismiss) {
      onClose()
    }
  }

  const containerAlignment = alwaysCentered
    ? 'items-center justify-center p-4'
    : 'items-end justify-center p-0 sm:items-center sm:p-4'

  const panelShape = alwaysCentered
    ? 'w-full max-w-md rounded-box animate-modal-center'
    : `w-full rounded-t-box rounded-b-none sm:rounded-box animate-modal-bottom sm:animate-modal-center ${SIZE_CLASSES[size]}`

  const panelMaxHeightClass = alwaysCentered
    ? 'max-h-[calc(100%-1rem)] sm:max-h-[90%]'
    : viewport.isKeyboardOpen
      ? 'max-h-[calc(100%-0.75rem)] sm:max-h-[90%]'
      : 'max-h-[92%] sm:max-h-[90%]'

  const footerPaddingClass =
    alwaysCentered || viewport.isKeyboardOpen
      ? 'px-4 py-3 sm:px-5 sm:py-3.5'
      : 'px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-3.5'

  const overlayStyle =
    viewport.height !== null
      ? {
          top: `${viewport.offsetTop}px`,
          height: `${viewport.height}px`,
        }
      : undefined

  const backdropStyle =
    isDragging && dragOffsetY > 0
      ? {
          opacity: Math.max(0.25, 1 - dragOffsetY / 320),
        }
      : undefined

  const panelStyle =
    dragOffsetY > 0
      ? {
          transform: `translateY(${dragOffsetY}px)`,
        }
      : undefined

  return createPortal(
    <div
      className={`fixed inset-x-0 z-40 flex ${viewport.height === null ? 'inset-y-0' : ''} ${containerAlignment}`}
      style={overlayStyle}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
    >
      {/* Lapisan latar belakang gelap semi-transparan dari warna neutral tema */}
      <div
        className="fixed inset-0 touch-none overscroll-none bg-neutral/60 backdrop-blur-[1px] transition-opacity"
        style={backdropStyle}
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-hidden="true"
      />

      {/* Panel utama modal */}
      <div
        className={`relative z-10 flex flex-col overflow-hidden border border-base-300 bg-base-100 text-base-content shadow-lg will-change-transform ${
          isDragging
            ? 'transition-none'
            : 'transition-transform duration-200 ease-out motion-reduce:transition-none'
        } ${panelMaxHeightClass} ${panelShape}`}
        style={panelStyle}
      >
        {/* Area gagang tarik dan kepala modal (mendukung gestur usap ke bawah di HP) */}
        <div
          className={!alwaysCentered ? 'shrink-0 touch-none select-none sm:touch-auto sm:select-auto' : 'shrink-0'}
          onPointerDown={!alwaysCentered ? handleDragStart : undefined}
          onPointerMove={!alwaysCentered ? handleDragMove : undefined}
          onPointerUp={!alwaysCentered ? (event) => finishDrag(event, false) : undefined}
          onPointerCancel={!alwaysCentered ? (event) => finishDrag(event, true) : undefined}
        >
          {/* Garis pegangan khusus tampilan bottom sheet di layar HP */}
          {!alwaysCentered ? (
            <div
              className="flex cursor-grab justify-center pt-2.5 pb-1 active:cursor-grabbing sm:hidden"
              aria-hidden="true"
            >
              <div className="h-1.5 w-11 rounded-full bg-base-300" />
            </div>
          ) : null}

          {title || !hideCloseButton ? (
            <div className="flex items-start justify-between gap-4 border-b border-base-300 px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="min-w-0 space-y-1">
                {title ? (
                  <h2 id={titleId} className="text-base font-semibold text-base-content sm:text-lg">
                    {title}
                  </h2>
                ) : null}
                {description ? (
                  <p id={descriptionId} className="text-xs leading-relaxed text-base-content/70 sm:text-sm">
                    {description}
                  </p>
                ) : null}
              </div>

              {!hideCloseButton ? (
                <Button
                  variant="ghost"
                  size="sm"
                  shape="square"
                  icon={X}
                  onClick={onClose}
                  className="text-base-content/70 hover:text-base-content"
                  aria-label="Tutup dialog"
                />
              ) : null}
            </div>
          ) : null}

          {headerExtra ? (
            <div className="border-b border-base-300 bg-base-200/40 px-4 py-2.5 sm:px-5">
              {headerExtra}
            </div>
          ) : null}
        </div>

        {/* Area isi modal yang bisa digulir halus saat keyboard muncul */}
        <div
          ref={bodyRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5"
        >
          {children}
        </div>

        {/* Kaki modal (CTA): maksimal 2 tombol sejajar 1 baris di HP tepat di atas keyboard, rata kanan di desktop */}
        {footer ? (
          <div
            className={`flex shrink-0 flex-row flex-nowrap items-center gap-2.5 border-t border-base-300 bg-base-200/60 [&>*]:min-w-0 [&>*]:flex-1 sm:justify-end sm:[&>*]:flex-none ${footerPaddingClass}`}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  )
}
