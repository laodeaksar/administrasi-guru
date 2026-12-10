import { type LucideIcon, MoreVertical } from 'lucide-react'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, type ButtonVariant } from './button'
import { BUTTON_ICON_CLASSES, getButtonClasses } from './button-styles'

export type TableRowActionVariant = 'default' | 'primary' | 'danger'

export interface TableRowActionItem {
  key: string
  label: string
  icon?: LucideIcon
  variant?: TableRowActionVariant
  // Gaya tombol ketika aksi ini tampil sendirian (tanpa dropdown)
  singleButtonVariant?: ButtonVariant
  onClick?: () => void
  href?: string
  external?: boolean
  disabled?: boolean
  loading?: boolean
  loadingLabel?: string
  title?: string
  ariaLabel?: string
}

export interface TableRowActionsProps {
  actions: ReadonlyArray<TableRowActionItem>
  menuLabel?: string
  busy?: boolean
}

interface MenuCoordinates {
  top: number
  left: number
}

const VIEWPORT_PADDING = 8
const MENU_GAP = 4
const ESTIMATED_MENU_WIDTH = 184

// Komponen reusable untuk kolom Aksi pada seluruh tabel:
// 1 aksi tampil sebagai tombol langsung, >1 aksi diringkas ke menu dropdown tombol titik tiga (melayang via portal agar tidak terpotong batas tabel)
export function TableRowActions({
  actions,
  menuLabel = 'Menu aksi',
  busy = false,
}: TableRowActionsProps) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<MenuCoordinates | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  const closeMenu = useCallback(() => {
    setOpen(false)
  }, [])

  const updateMenuPosition = useCallback(() => {
    const triggerEl = triggerRef.current
    if (!triggerEl) return

    const triggerRect = triggerEl.getBoundingClientRect()
    const menuEl = menuRef.current
    const menuWidth = menuEl?.offsetWidth || ESTIMATED_MENU_WIDTH
    const menuHeight = menuEl?.offsetHeight || 160

    // Rata kanan sejajar tombol pembuka, tetap aman di dalam batas kiri/kanan layar
    const rawLeft = triggerRect.right - menuWidth
    const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - menuWidth - VIEWPORT_PADDING)
    const left = Math.min(Math.max(VIEWPORT_PADDING, rawLeft), maxLeft)

    // Buka ke bawah jika ruang cukup, otomatis balik ke atas bila dekat tepi bawah layar
    const spaceBelow = window.innerHeight - triggerRect.bottom - VIEWPORT_PADDING
    const spaceAbove = triggerRect.top - VIEWPORT_PADDING
    const openUpward = spaceBelow < menuHeight + MENU_GAP && spaceAbove > spaceBelow

    const rawTop = openUpward
      ? triggerRect.top - menuHeight - MENU_GAP
      : triggerRect.bottom + MENU_GAP
    const maxTop = Math.max(VIEWPORT_PADDING, window.innerHeight - menuHeight - VIEWPORT_PADDING)
    const top = Math.min(Math.max(VIEWPORT_PADDING, rawTop), maxTop)

    setCoords({ top, left })
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    updateMenuPosition()
  }, [open, updateMenuPosition])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return
      }
      closeMenu()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeMenu()
        triggerRef.current?.focus()
      }
    }

    const handleScrollOrResize = () => {
      closeMenu()
    }

    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', handleScrollOrResize, true)
    window.addEventListener('resize', handleScrollOrResize)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [open, closeMenu])

  if (actions.length === 0) {
    return null
  }

  // Jika hanya ada 1 aksi pada baris ini, tampilkan langsung sebagai satu tombol/tautan
  if (actions.length === 1) {
    const single = actions[0]
    const SingleIcon = single.icon
    const isSingleDisabled = Boolean(single.disabled || busy)
    const singleVariant: ButtonVariant =
      single.singleButtonVariant ??
      (single.variant === 'primary'
        ? 'primary'
        : single.variant === 'danger'
          ? 'ghost-error'
          : 'outline')

    if (single.href) {
      return (
        <div className="inline-flex items-center justify-end">
          <a
            href={single.href}
            target={single.external ? '_blank' : undefined}
            rel={single.external ? 'noopener noreferrer' : undefined}
            title={single.title}
            aria-label={single.ariaLabel}
            className={getButtonClasses({
              variant: singleVariant,
              size: 'xs',
              className:
                singleVariant === 'ghost' ? 'text-primary hover:bg-primary/10' : undefined,
            })}
          >
            {SingleIcon ? <SingleIcon className={BUTTON_ICON_CLASSES.xs} aria-hidden="true" /> : null}
            <span>{single.label}</span>
          </a>
        </div>
      )
    }

    return (
      <div className="inline-flex items-center justify-end">
        <Button
          variant={singleVariant}
          size="xs"
          icon={SingleIcon}
          disabled={isSingleDisabled}
          loading={single.loading}
          loadingLabel={single.loadingLabel}
          onClick={single.onClick}
          title={single.title}
          aria-label={single.ariaLabel}
        >
          {single.label}
        </Button>
      </div>
    )
  }

  // Pisahkan aksi biasa dan aksi hapus (danger) agar aksi hapus selalu di bawah dengan garis pemisah
  const regularActions = actions.filter((action) => action.variant !== 'danger')
  const dangerActions = actions.filter((action) => action.variant === 'danger')
  const isTriggerLoading = busy || actions.some((action) => action.loading)
  const isTriggerDisabled = actions.every((action) => action.disabled)

  const renderMenuItem = (action: TableRowActionItem) => {
    const Icon = action.icon
    const isDisabled = Boolean(action.disabled || busy)
    const toneClass =
      action.variant === 'danger'
        ? 'text-error hover:bg-error/10 focus-visible:bg-error/10'
        : action.variant === 'primary'
          ? 'text-primary hover:bg-primary/10 focus-visible:bg-primary/10'
          : 'text-base-content hover:bg-base-200 focus-visible:bg-base-200'

    const baseItemClass = `flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-field px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 ${toneClass}`

    if (action.href) {
      return (
        <a
          key={action.key}
          role="menuitem"
          href={isDisabled ? undefined : action.href}
          target={action.external ? '_blank' : undefined}
          rel={action.external ? 'noopener noreferrer' : undefined}
          aria-disabled={isDisabled || undefined}
          title={action.title}
          aria-label={action.ariaLabel}
          onClick={(event) => {
            if (isDisabled) {
              event.preventDefault()
              return
            }
            closeMenu()
          }}
          className={`${baseItemClass} ${isDisabled ? 'pointer-events-none opacity-45' : ''}`}
        >
          {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
          <span>{action.label}</span>
        </a>
      )
    }

    return (
      <button
        key={action.key}
        type="button"
        role="menuitem"
        disabled={isDisabled}
        title={action.title}
        aria-label={action.ariaLabel}
        onClick={() => {
          closeMenu()
          action.onClick?.()
        }}
        className={baseItemClass}
      >
        {action.loading ? (
          <span className="loading loading-spinner loading-xs shrink-0" aria-hidden="true" />
        ) : Icon ? (
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : null}
        <span>{action.loading && action.loadingLabel ? action.loadingLabel : action.label}</span>
      </button>
    )
  }

  return (
    <div className="inline-flex items-center justify-end">
      <Button
        ref={triggerRef}
        variant="ghost"
        size="xs"
        shape="square"
        icon={MoreVertical}
        loading={isTriggerLoading}
        disabled={isTriggerDisabled}
        aria-label={menuLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={menuLabel}
        onClick={() => {
          setOpen((prev) => !prev)
        }}
        className="text-base-content/75 hover:bg-base-200 hover:text-base-content"
      />

      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-label={menuLabel}
              style={
                coords
                  ? { top: `${coords.top}px`, left: `${coords.left}px` }
                  : { top: '-9999px', left: '-9999px' }
              }
              className="fixed z-50 min-w-44 rounded-box border border-base-300 bg-base-100 p-1 shadow-lg"
            >
              <div className="space-y-0.5">{regularActions.map(renderMenuItem)}</div>
              {regularActions.length > 0 && dangerActions.length > 0 ? (
                <div role="separator" className="my-1 border-t border-base-300" />
              ) : null}
              {dangerActions.length > 0 ? (
                <div className="space-y-0.5">{dangerActions.map(renderMenuItem)}</div>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
