import { useIsFetching } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  BookOpenText,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileQuestion,
  FileText,
  FolderOpen,
  GraduationCap,
  HeartHandshake,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  School,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { openChangePasswordModal } from '@/features/auth/lib/change-password-modal-store'
import { lockBodyScroll } from '@/lib/scroll-lock'
import { USER_ROLES } from '@/shared/constants/roles'
import type { AuthUser } from '@/shared/types/auth'
import { SidebarUserDropdown } from './sidebar-user-dropdown'
import { ThemeToggle } from './theme-toggle'

export type AppShellNavItem =
  | {
      to: string
      label: string
      icon: typeof LayoutDashboard
      matchPrefix?: boolean
      actionId?: never
      onClick?: never
    }
  | {
      actionId: string
      label: string
      icon: typeof LayoutDashboard
      onClick: () => void
      to?: never
      matchPrefix?: never
    }

export interface AppShellNavSection {
  title?: string
  items: AppShellNavItem[]
}

export interface AppShellProps {
  children: ReactNode
  user?: AuthUser | null
  onLogout?: () => void
  isLoggingOut?: boolean
}

// Menu navigasi dinamis sesuai peran dari Router Context (hanya halaman yang sudah tersedia, tanpa tautan mati)
function getAvailableNavSections(user?: AuthUser | null): AppShellNavSection[] {
  const role = user?.role
  const isAdminOrPrincipal = role === USER_ROLES.ADMIN || role === USER_ROLES.HEADMASTER
  const canViewTeachingMenus =
    role === USER_ROLES.ADMIN || role === USER_ROLES.HEADMASTER || role === USER_ROLES.TEACHER

  const mainItems: AppShellNavItem[] = [
    {
      to: '/dasbor',
      label: 'Dasbor',
      icon: LayoutDashboard,
    },
  ]

  if (isAdminOrPrincipal) {
    mainItems.push({
      to: '/supervisi',
      label: 'Supervisi Digital',
      icon: ShieldCheck,
    })
  }

  if (canViewTeachingMenus) {
    mainItems.push(
      {
        to: '/jadwal-mengajar',
        label: 'Jadwal Mengajar',
        icon: CalendarClock,
      },
      {
        to: '/jurnal-mengajar',
        label: 'Jurnal Mengajar',
        icon: BookOpenText,
        matchPrefix: true,
      },
    )
  }

  if (role) {
    mainItems.push(
      {
        to: '/presensi',
        label: 'Presensi',
        icon: ClipboardCheck,
      },
      {
        to: '/nilai',
        label: 'Nilai',
        icon: Award,
        matchPrefix: true,
      },
      {
        to: '/kalender-akademik',
        label: 'Kalender Akademik',
        icon: CalendarDays,
      },
    )
  }

  if (canViewTeachingMenus) {
    mainItems.push(
      {
        to: '/analisis-soal',
        label: 'Analisis Soal',
        icon: BarChart3,
      },
      {
        to: '/tugas',
        label: 'Tugas Online',
        icon: ClipboardList,
        matchPrefix: true,
      },
    )
  }

  if (role === USER_ROLES.TEACHER || role === USER_ROLES.HEADMASTER) {
    mainItems.push(
      {
        to: '/perangkat-ajar',
        label: 'Perangkat Ajar',
        icon: FileText,
        matchPrefix: true,
      },
      {
        to: '/bank-soal',
        label: 'Bank Soal',
        icon: FileQuestion,
      },
      {
        to: '/catatan-sikap',
        label: 'Catatan Sikap',
        icon: HeartHandshake,
      },
    )
  }

  if (role === USER_ROLES.STUDENT) {
    mainItems.push({
      to: '/tugas-saya',
      label: 'Tugas Saya',
      icon: ClipboardList,
      matchPrefix: true,
    })
  }

  if (
    role === USER_ROLES.TEACHER ||
    role === USER_ROLES.HEADMASTER ||
    role === USER_ROLES.STUDENT
  ) {
    mainItems.push({
      to: '/bank-materi',
      label: 'Bank Materi',
      icon: FolderOpen,
    })
  }

  if (role === USER_ROLES.TEACHER && user?.isHomeroomTeacher) {
    mainItems.push({
      to: '/kelas-perwalian',
      label: 'Kelas Perwalian',
      icon: UserCheck,
    })
  }

  const sections: AppShellNavSection[] = [{ items: mainItems }]

  if (isAdminOrPrincipal) {
    sections.push({
      title: 'Data Dasar',
      items: [
        {
          to: '/data-dasar/kelas',
          label: 'Kelas',
          icon: School,
        },
        {
          to: '/data-dasar/siswa',
          label: 'Siswa',
          icon: GraduationCap,
        },
        {
          to: '/data-dasar/mata-pelajaran',
          label: 'Mata Pelajaran',
          icon: BookMarked,
        },
        {
          to: '/data-dasar/penugasan-mengajar',
          label: 'Penugasan Mengajar',
          icon: Users,
        },
      ],
    })
  }

  const accountItems: AppShellNavItem[] = [
    {
      to: '/pengaturan',
      label: 'Pengaturan',
      icon: Settings,
      matchPrefix: true,
    },
    {
      actionId: 'change-password',
      label: 'Ganti Kata Sandi',
      icon: KeyRound,
      onClick: openChangePasswordModal,
    },
  ]

  sections.push({
    title: 'Akun & Pengaturan',
    items: accountItems,
  })

  return sections
}

// Kerangka halaman utama setelah login (_app): header, sidebar desktop, drawer HP, info peran, logout, dan ThemeToggle
export function AppShell({
  children,
  user,
  onLogout,
  isLoggingOut = false,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isRoutePending = useRouterState({
    select: (state) => state.status === 'pending' || state.isLoading,
  })
  const activeFetchingCount = useIsFetching()
  const isNavigatingOrLoading = isRoutePending || activeFetchingCount > 0
  const navSections = getAvailableNavSections(user)

  // Mengunci scroll halaman belakang saat drawer HP/tablet terbuka, mendukung Escape, dan otomatis tutup saat layar melebar ke desktop
  useEffect(() => {
    if (!mobileMenuOpen) return

    const unlockScroll = lockBodyScroll()
    const desktopMediaQuery = window.matchMedia('(min-width: 1024px)')

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false)
      }
    }

    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setMobileMenuOpen(false)
      }
    }

    if (desktopMediaQuery.matches) {
      setMobileMenuOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    desktopMediaQuery.addEventListener('change', handleViewportChange)
    return () => {
      unlockScroll()
      window.removeEventListener('keydown', handleKeyDown)
      desktopMediaQuery.removeEventListener('change', handleViewportChange)
    }
  }, [mobileMenuOpen])

  const renderNavLinks = () => (
    <nav aria-label="Navigasi utama" className="space-y-4 p-3">
      {navSections.map((section, sectionIdx) => (
        <div key={section.title ?? `section-${sectionIdx}`} className="space-y-1">
          {section.title ? (
            <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-base-content/50 uppercase">
              {section.title}
            </p>
          ) : null}
          {section.items.map((item) => {
            const Icon = item.icon

            if (item.onClick) {
              return (
                <button
                  key={item.actionId}
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false)
                    item.onClick()
                  }}
                  className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-field px-3 py-2 text-left text-sm font-medium whitespace-nowrap text-base-content/80 transition-colors hover:bg-base-200 hover:text-base-content"
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              )
            }

            const isActive = item.matchPrefix
              ? pathname === item.to || pathname.startsWith(`${item.to}/`)
              : pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex min-h-11 items-center gap-3 rounded-field px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-primary text-primary-content'
                    : 'text-base-content/80 hover:bg-base-200 hover:text-base-content'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            )
          })}
        </div>
      ))}
    </nav>
  )

  return (
    <div className="flex min-h-svh flex-col bg-base-200 text-base-content lg:flex-row">
      {/* Sidebar tetap setinggi layar untuk desktop: daftar menu digulir mandiri tanpa menggerakkan halaman utama */}
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col overflow-hidden border-r border-base-300 bg-base-100 lg:flex">
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-base-300 px-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-field bg-primary text-primary-content">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="truncate text-base font-bold tracking-tight text-base-content">
            Kasiaar
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{renderNavLinks()}</div>

        {user ? (
          <SidebarUserDropdown
            user={user}
            onLogout={onLogout}
            onChangePassword={openChangePasswordModal}
            isLoggingOut={isLoggingOut}
          />
        ) : null}
      </aside>

      {/* Laci navigasi (drawer) khusus layar HP/tablet dengan isolasi gulir penuh */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-30 flex h-dvh overscroll-none lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
        >
          <div
            className="fixed inset-0 touch-none overscroll-none bg-neutral/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full max-h-dvh w-72 max-w-[82vw] flex-col overflow-hidden border-r border-base-300 bg-base-100">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-base-300 px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-field bg-primary text-primary-content">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="text-base font-bold tracking-tight text-base-content">
                  Kasiaar
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                shape="square"
                icon={X}
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
              />
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {renderNavLinks()}
            </div>

            {user ? (
              <SidebarUserDropdown
                user={user}
                onLogout={onLogout}
                onChangePassword={openChangePasswordModal}
                isLoggingOut={isLoggingOut}
                onActionComplete={() => setMobileMenuOpen(false)}
                withSafeAreaBottom
              />
            ) : null}
          </aside>
        </div>
      ) : null}

      {/* Area header + konten utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-base-300 bg-base-100 px-4 lg:px-6">
          {/* Indikator progres tipis di tepi atas saat pindah halaman atau memuat data */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-primary/15 transition-opacity duration-150 ${
              isNavigatingOrLoading ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="animate-top-progress h-full w-1/2 bg-primary" />
          </div>
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              shape="square"
              icon={Menu}
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden"
              aria-label="Buka menu navigasi"
            />

            <Link
              to="/dasbor"
              className="flex items-center gap-2 text-base font-bold tracking-tight whitespace-nowrap text-base-content lg:hidden"
            >
              <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Kasiaar</span>
            </Link>

            <span className="hidden text-sm font-medium text-base-content/70 lg:inline">
              Administrasi Guru · Kurikulum Merdeka
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            {onLogout ? (
              <Button
                variant="ghost"
                size="sm"
                icon={LogOut}
                loading={isLoggingOut}
                onClick={onLogout}
                className="hidden min-h-9! text-base-content/80 hover:text-error sm:inline-flex"
              >
                Keluar
              </Button>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  )
}
