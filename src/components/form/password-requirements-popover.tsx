import { CheckCircle2, Circle } from 'lucide-react'
import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import { evaluatePasswordRules } from '@/shared/schemas/password'

export type PasswordPopoverPlacement = 'top' | 'bottom'

export interface PasswordRequirementsPopoverProps {
  password: string
  open: boolean
  placement?: PasswordPopoverPlacement
  inline?: boolean
  // Acuan elemen kolom input agar popover dapat melayang lewat portal tanpa terpotong gulir modal
  anchorRef?: RefObject<HTMLElement | null>
}

interface FloatingCoords {
  top: number
  left: number
  width: number
}

const POPOVER_GAP = 8
const VIEWPORT_PADDING = 12
const DEFAULT_POPOVER_HEIGHT = 176
const emptySubscribe = () => () => {}

function PasswordRequirementsList({ password }: { password: string }) {
  const rules = evaluatePasswordRules(password)

  return (
    <>
      <p className="mb-2 text-xs font-semibold text-base-content/80">Syarat kata sandi:</p>
      <ul className="space-y-1.5">
        {rules.map((rule) => (
          <li key={rule.id} className="flex items-center gap-2 text-xs">
            {rule.met ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-success transition-colors"
                aria-hidden="true"
              />
            ) : (
              <Circle
                className="h-4 w-4 shrink-0 text-base-content/40 transition-colors"
                aria-hidden="true"
              />
            )}
            <span className={rule.met ? 'font-medium text-base-content' : 'text-base-content/70'}>
              {rule.label}
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}

// Popover melayang berbasis portal yang memprioritaskan posisi di atas kolom dan otomatis pindah ke bawah bila layar sempit
function FloatingPasswordRequirementsPopover({
  password,
  placement,
  anchorRef,
}: {
  password: string
  placement: PasswordPopoverPlacement
  anchorRef: RefObject<HTMLElement | null>
}) {
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const [coords, setCoords] = useState<FloatingCoords | null>(null)
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  const updatePosition = useCallback(() => {
    const anchorEl = anchorRef.current
    if (!anchorEl || typeof window === 'undefined') {
      return
    }

    const anchorRect = anchorEl.getBoundingClientRect()
    const popoverHeight = popoverRef.current?.offsetHeight || DEFAULT_POPOVER_HEIGHT

    const vv = window.visualViewport
    const viewportTop = vv ? vv.offsetTop : 0
    const viewportHeight = vv ? vv.height : window.innerHeight
    const viewportBottom = viewportTop + viewportHeight
    const viewportLeft = vv ? vv.offsetLeft : 0
    const viewportWidth = vv ? vv.width : window.innerWidth

    const width = Math.min(anchorRect.width, Math.max(220, viewportWidth - VIEWPORT_PADDING * 2))
    const maxLeft = Math.max(
      viewportLeft + VIEWPORT_PADDING,
      viewportLeft + viewportWidth - width - VIEWPORT_PADDING,
    )
    const left = Math.min(Math.max(viewportLeft + VIEWPORT_PADDING, anchorRect.left), maxLeft)

    const spaceAbove = anchorRect.top - viewportTop - VIEWPORT_PADDING
    const spaceBelow = viewportBottom - anchorRect.bottom - VIEWPORT_PADDING

    const resolvedPlacement: PasswordPopoverPlacement =
      placement === 'top'
        ? spaceAbove >= popoverHeight + POPOVER_GAP || spaceAbove >= spaceBelow
          ? 'top'
          : 'bottom'
        : spaceBelow >= popoverHeight + POPOVER_GAP || spaceBelow >= spaceAbove
          ? 'bottom'
          : 'top'

    const rawTop =
      resolvedPlacement === 'top'
        ? anchorRect.top - popoverHeight - POPOVER_GAP
        : anchorRect.bottom + POPOVER_GAP
    const minTop = viewportTop + VIEWPORT_PADDING
    const maxTop = Math.max(minTop, viewportBottom - popoverHeight - VIEWPORT_PADDING)
    const top = Math.min(Math.max(minTop, rawTop), maxTop)

    setCoords((prev) => {
      if (prev && prev.top === top && prev.left === left && prev.width === width) {
        return prev
      }
      return { top, left, width }
    })
  }, [anchorRef, placement])

  useLayoutEffect(() => {
    if (!mounted) return
    updatePosition()
  }, [mounted, updatePosition])

  useEffect(() => {
    if (!mounted) return

    let rafId: number | null = null
    const scheduleUpdate = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        updatePosition()
      })
    }

    const vv = window.visualViewport
    window.addEventListener('scroll', scheduleUpdate, true)
    window.addEventListener('resize', scheduleUpdate)
    vv?.addEventListener('resize', scheduleUpdate)
    vv?.addEventListener('scroll', scheduleUpdate)

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
      window.removeEventListener('scroll', scheduleUpdate, true)
      window.removeEventListener('resize', scheduleUpdate)
      vv?.removeEventListener('resize', scheduleUpdate)
      vv?.removeEventListener('scroll', scheduleUpdate)
    }
  }, [mounted, updatePosition])

  if (!mounted) {
    return null
  }

  return createPortal(
    <div
      ref={popoverRef}
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed z-[45] rounded-box border border-base-300 bg-base-100 p-3.5 text-base-content shadow-lg"
      style={
        coords
          ? {
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }
          : {
              top: 0,
              left: 0,
              visibility: 'hidden',
            }
      }
    >
      <PasswordRequirementsList password={password} />
    </div>,
    document.body,
  )
}

// Daftar syarat kata sandi yang muncul saat kolom kata sandi dipilih.
// Mendukung mode melayang via portal (dengan anchorRef), mode melayang absolut, maupun mode inline.
export function PasswordRequirementsPopover({
  password,
  open,
  placement = 'top',
  inline = false,
  anchorRef,
}: PasswordRequirementsPopoverProps) {
  if (!open) {
    return null
  }

  if (!inline && anchorRef) {
    return (
      <FloatingPasswordRequirementsPopover
        password={password}
        placement={placement}
        anchorRef={anchorRef}
      />
    )
  }

  const positionClass = placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
  const containerClass = inline
    ? 'mt-2 rounded-field border border-base-300 bg-base-200/50 p-3 text-base-content'
    : `pointer-events-none animate-modal-center absolute right-0 left-0 z-30 rounded-box border border-base-300 bg-base-100 p-3.5 text-base-content shadow-lg ${positionClass}`

  return (
    <div role="status" aria-live="polite" className={containerClass}>
      <PasswordRequirementsList password={password} />
    </div>
  )
}
