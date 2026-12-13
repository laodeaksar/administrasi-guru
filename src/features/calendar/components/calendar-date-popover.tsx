import { CalendarDays, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Badge } from '@/components/ui/badge'
import { getCalendarBadgeVariant } from '@/features/calendar/columns/admin-calendar-columns'
import { formatDate } from '@/lib/format'
import { CALENDAR_EVENT_LABELS } from '@/shared/constants/calendar'
import type { AcademicCalendarEventDto } from '@/shared/types/calendar'

export interface CalendarDatePopoverProps {
  isoDate: string
  events: AcademicCalendarEventDto[]
  anchorEl: HTMLElement | null
  onClose: () => void
}

interface FloatingPopoverCoords {
  top: number
  left: number
  width: number
  placement: 'top' | 'bottom'
  arrowLeft: number
}

const POPOVER_GAP = 8
const VIEWPORT_PADDING = 12
const MAX_POPOVER_WIDTH = 320
const DEFAULT_POPOVER_HEIGHT = 200
const ARROW_EDGE_MARGIN = 18
const emptySubscribe = () => () => {}

function formatEventDateRange(startDate: string, endDate: string): string {
  if (startDate === endDate) {
    return formatDate(startDate, 'medium')
  }
  return `${formatDate(startDate, 'medium')} – ${formatDate(endDate, 'medium')}`
}

// Popover melayang berbasis portal untuk menampilkan rincian agenda saat tanggal beragenda diklik/diketuk
export function CalendarDatePopover({
  isoDate,
  events,
  anchorEl,
  onClose,
}: CalendarDatePopoverProps) {
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const [coords, setCoords] = useState<FloatingPopoverCoords | null>(null)
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  const updatePosition = useCallback(() => {
    if (!anchorEl || !anchorEl.isConnected || typeof window === 'undefined') {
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

    const width = Math.min(MAX_POPOVER_WIDTH, Math.max(240, viewportWidth - VIEWPORT_PADDING * 2))
    const anchorCenterX = anchorRect.left + anchorRect.width / 2

    const minLeft = viewportLeft + VIEWPORT_PADDING
    const maxLeft = Math.max(minLeft, viewportLeft + viewportWidth - width - VIEWPORT_PADDING)
    const desiredLeft = anchorCenterX - width / 2
    const left = Math.min(Math.max(minLeft, desiredLeft), maxLeft)

    const spaceAbove = anchorRect.top - viewportTop - VIEWPORT_PADDING
    const spaceBelow = viewportBottom - anchorRect.bottom - VIEWPORT_PADDING
    const placement: 'top' | 'bottom' =
      spaceBelow >= popoverHeight + POPOVER_GAP || spaceBelow >= spaceAbove ? 'bottom' : 'top'

    const rawTop =
      placement === 'bottom'
        ? anchorRect.bottom + POPOVER_GAP
        : anchorRect.top - popoverHeight - POPOVER_GAP
    const minTop = viewportTop + VIEWPORT_PADDING
    const maxTop = Math.max(minTop, viewportBottom - popoverHeight - VIEWPORT_PADDING)
    const top = Math.min(Math.max(minTop, rawTop), maxTop)

    const arrowLeft = Math.min(
      Math.max(ARROW_EDGE_MARGIN, anchorCenterX - left),
      width - ARROW_EDGE_MARGIN,
    )

    setCoords((prev) => {
      if (
        prev &&
        prev.top === top &&
        prev.left === left &&
        prev.width === width &&
        prev.placement === placement &&
        prev.arrowLeft === arrowLeft
      ) {
        return prev
      }
      return { top, left, width, placement, arrowLeft }
    })
  }, [anchorEl])

  useLayoutEffect(() => {
    if (!mounted) return
    updatePosition()
  }, [mounted, updatePosition, isoDate, events.length])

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

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        anchorEl?.focus()
      }
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (popoverRef.current?.contains(target)) return
      if (anchorEl?.contains(target)) return
      // Biarkan klik pada tombol tanggal beragenda lain ditangani langsung oleh handler onClick sel tersebut
      if (target.closest('[data-calendar-date-trigger="true"]')) return
      onClose()
    }

    const vv = window.visualViewport
    window.addEventListener('scroll', scheduleUpdate, true)
    window.addEventListener('resize', scheduleUpdate)
    vv?.addEventListener('resize', scheduleUpdate)
    vv?.addEventListener('scroll', scheduleUpdate)
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
      window.removeEventListener('scroll', scheduleUpdate, true)
      window.removeEventListener('resize', scheduleUpdate)
      vv?.removeEventListener('resize', scheduleUpdate)
      vv?.removeEventListener('scroll', scheduleUpdate)
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [anchorEl, mounted, onClose, updatePosition])

  if (!mounted || !anchorEl || events.length === 0) {
    return null
  }

  return createPortal(
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`Agenda tanggal ${formatDate(isoDate, 'full')}`}
      className="fixed z-40 rounded-box border border-base-300 bg-base-100 text-base-content shadow-xl"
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
      {/* Penunjuk kecil ke arah kotak tanggal pemicu */}
      {coords ? (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-base-300 bg-base-100 ${
            coords.placement === 'bottom'
              ? '-top-1.5 border-t border-l'
              : '-bottom-1.5 border-r border-b'
          }`}
          style={{ left: coords.arrowLeft }}
        />
      ) : null}

      {/* Header tanggal lengkap dan tombol tutup */}
      <div className="flex items-start justify-between gap-2 border-b border-base-300 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="truncate text-xs font-semibold text-base-content">
            {formatDate(isoDate, 'full')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onClose()
            anchorEl?.focus()
          }}
          aria-label="Tutup rincian tanggal"
          className="btn btn-ghost btn-xs btn-circle -mt-0.5 -mr-1 shrink-0 text-base-content/65 hover:text-base-content"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Daftar agenda pada tanggal terpilih */}
      <ul className="max-h-64 divide-y divide-base-300 overflow-y-auto px-3.5 py-1">
        {events.map((eventItem) => (
          <li key={eventItem.id} className="space-y-1.5 py-2.5">
            <Badge variant={getCalendarBadgeVariant(eventItem.type)} size="xs">
              {CALENDAR_EVENT_LABELS[eventItem.type]}
            </Badge>
            <p className="text-sm leading-snug font-medium text-base-content">
              {eventItem.description}
            </p>
            <p className="text-xs tabular-nums text-base-content/65">
              {formatEventDateRange(eventItem.startDate, eventItem.endDate)}
            </p>
          </li>
        ))}
      </ul>
    </div>,
    document.body,
  )
}
