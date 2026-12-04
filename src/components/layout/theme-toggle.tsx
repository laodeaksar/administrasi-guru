import { useStore } from '@tanstack/react-store'
import { Moon, Sun } from 'lucide-react'
import { useContext, useSyncExternalStore } from 'react'
import { InitialThemeContext, themeStore, toggleTheme } from '@/lib/theme-store'

const emptySubscribe = () => () => {}

export interface ThemeToggleProps {
  showLabel?: boolean
  className?: string
}

// Tombol pengalih tema terang/gelap yang membaca dan mengubah state di TanStack React Store.
// Memakai nilai tema awal dari SSR sebelum hidrasi selesai agar ikon tidak pernah berbeda antara server dan browser.
export function ThemeToggle({ showLabel = false, className = '' }: ThemeToggleProps) {
  const initialTheme = useContext(InitialThemeContext)
  const storeResolvedTheme = useStore(themeStore, (state) => state.resolvedTheme)
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  )

  const resolvedTheme = hydrated
    ? storeResolvedTheme
    : initialTheme === 'dark'
      ? 'dark'
      : 'light'
  const isDark = resolvedTheme === 'dark'

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`btn btn-ghost min-h-10 gap-2 text-base-content hover:bg-base-200 ${
        showLabel ? 'px-3' : 'btn-square'
      } ${className}`}
      aria-label={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
      title={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
    >
      {isDark ? (
        <Sun className="h-5 w-5 shrink-0" aria-hidden="true" />
      ) : (
        <Moon className="h-5 w-5 shrink-0" aria-hidden="true" />
      )}
      {showLabel ? (
        <span className="whitespace-nowrap text-sm font-medium">
          {isDark ? 'Tema Terang' : 'Tema Gelap'}
        </span>
      ) : null}
    </button>
  )
}
