import { useStore } from '@tanstack/react-store'
import { Moon, Sun } from 'lucide-react'
import { useContext, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { InitialThemeContext, themeStore, toggleTheme } from '@/lib/theme-store'

const emptySubscribe = () => () => {}

export interface ThemeToggleProps {
  showLabel?: boolean
  variant?: 'button' | 'switch'
  className?: string
}

// Tombol atau sakelar pengalih tema terang/gelap yang membaca dan mengubah state di TanStack React Store.
// Memakai nilai tema awal dari SSR sebelum hidrasi selesai agar ikon tidak pernah berbeda antara server dan browser.
export function ThemeToggle({
  showLabel = false,
  variant = 'button',
  className = '',
}: ThemeToggleProps) {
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

  if (variant === 'switch') {
    const Icon = isDark ? Moon : Sun
    return (
      <label
        className={`flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-field px-2.5 py-2 text-sm font-medium text-base-content transition-colors hover:bg-base-200 ${className}`.trim()}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon className="h-4 w-4 shrink-0 text-base-content/75" aria-hidden="true" />
          <span className="truncate">Mode Gelap</span>
        </span>
        <input
          type="checkbox"
          className="toggle toggle-sm toggle-primary shrink-0"
          checked={isDark}
          onChange={toggleTheme}
          aria-label={isDark ? 'Nonaktifkan mode gelap' : 'Aktifkan mode gelap'}
        />
      </label>
    )
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      shape={showLabel ? 'default' : 'square'}
      icon={isDark ? Sun : Moon}
      onClick={toggleTheme}
      className={`${showLabel ? 'px-3' : ''} ${className}`.trim()}
      aria-label={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
      title={isDark ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
    >
      {showLabel ? (isDark ? 'Tema Terang' : 'Tema Gelap') : null}
    </Button>
  )
}
