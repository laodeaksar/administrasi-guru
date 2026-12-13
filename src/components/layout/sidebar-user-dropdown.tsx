import { Link } from '@tanstack/react-router'
import { ChevronsUpDown, KeyRound, LogOut, User, UserCheck } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { USER_ROLE_LABELS } from '@/shared/constants/roles'
import type { AuthUser } from '@/shared/types/auth'
import { ThemeToggle } from './theme-toggle'

export interface SidebarUserDropdownProps {
  user: AuthUser
  onLogout?: () => void
  onChangePassword?: () => void
  isLoggingOut?: boolean
  onActionComplete?: () => void
  withSafeAreaBottom?: boolean
}

function getUserInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

// Dropdown profil pengguna pada bagian bawah sidebar: memuat detail akun, pintasan akun, pengalih mode gelap, dan tombol keluar
export function SidebarUserDropdown({
  user,
  onLogout,
  onChangePassword,
  isLoggingOut = false,
  onActionComplete,
  withSafeAreaBottom = false,
}: SidebarUserDropdownProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuId = useId()

  const roleLabel = USER_ROLE_LABELS[user.role]
  const identifierText = user.role === 'siswa' ? `NISN ${user.nisn ?? '-'}` : user.email
  const subtitleText = user.isHomeroomTeacher ? `${roleLabel} · Wali Kelas` : roleLabel
  const initials = getUserInitials(user.name)

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (target && containerRef.current?.contains(target)) {
        return
      }
      setOpen(false)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    // Tangkap di fase capture agar tombol Escape menutup dropdown dulu sebelum menutup drawer HP
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [open])

  return (
    <div
      ref={containerRef}
      className={`relative shrink-0 border-t border-base-300 bg-base-100 px-3 pt-2.5 ${
        withSafeAreaBottom ? 'pb-[max(0.75rem,env(safe-area-inset-bottom))]' : 'pb-2.5'
      }`}
    >
      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Menu akun pengguna"
          className="absolute right-3 bottom-full left-3 z-30 mb-2 rounded-box border border-base-300 bg-base-100 text-base-content shadow-xl"
        >
          {/* Detail pengguna */}
          <div className="space-y-1 border-b border-base-300 px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-base-content" title={user.name}>
              {user.name}
            </p>
            <p className="truncate text-xs text-base-content/65" title={identifierText}>
              {identifierText}
            </p>
            {user.role !== 'siswa' && user.nip ? (
              <p className="truncate text-xs tabular-nums text-base-content/60">NIP {user.nip}</p>
            ) : null}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Badge variant="primary" size="xs">
                {roleLabel}
              </Badge>
              {user.isHomeroomTeacher ? (
                <Badge variant="info" size="xs" icon={UserCheck}>
                  Wali Kelas
                </Badge>
              ) : null}
            </div>
          </div>

          {/* Pintasan pengaturan akun & ganti kata sandi */}
          <div className="space-y-0.5 border-b border-base-300 p-1.5">
            <Link
              to="/pengaturan/akun"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onActionComplete?.()
              }}
              className="flex min-h-10 w-full items-center gap-2.5 rounded-field px-2.5 py-2 text-sm font-medium text-base-content transition-colors hover:bg-base-200"
            >
              <User className="h-4 w-4 shrink-0 text-base-content/75" aria-hidden="true" />
              <span className="truncate">Pengaturan Akun</span>
            </Link>

            {onChangePassword ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  onActionComplete?.()
                  onChangePassword()
                }}
                className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-field px-2.5 py-2 text-left text-sm font-medium text-base-content transition-colors hover:bg-base-200"
              >
                <KeyRound className="h-4 w-4 shrink-0 text-base-content/75" aria-hidden="true" />
                <span className="truncate">Ganti Kata Sandi</span>
              </button>
            ) : null}
          </div>

          {/* Sakelar mode gelap */}
          <div className={onLogout ? 'border-b border-base-300 p-1.5' : 'p-1.5'}>
            <ThemeToggle variant="switch" />
          </div>

          {/* Tombol keluar */}
          {onLogout ? (
            <div className="p-1.5">
              <button
                type="button"
                role="menuitem"
                disabled={isLoggingOut}
                onClick={() => {
                  setOpen(false)
                  onActionComplete?.()
                  onLogout()
                }}
                className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-field px-2.5 py-2 text-left text-sm font-medium text-error transition-colors hover:bg-error/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoggingOut ? (
                  <span
                    className="loading loading-spinner loading-xs shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{isLoggingOut ? 'Sedang keluar...' : 'Keluar'}</span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex min-h-12 w-full cursor-pointer items-center gap-2.5 rounded-field px-2 py-1.5 text-left transition-colors hover:bg-base-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
          open ? 'bg-base-200' : ''
        }`}
      >
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary"
        >
          {initials}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-base-content">
            {user.name}
          </span>
          <span className="block truncate text-xs text-base-content/65">{subtitleText}</span>
        </span>

        <ChevronsUpDown
          className="h-4 w-4 shrink-0 text-base-content/55"
          aria-hidden="true"
        />
      </button>
    </div>
  )
}
