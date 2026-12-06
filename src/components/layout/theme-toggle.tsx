import { useStore } from '@tanstack/react-store'
import { Moon, Sun } from 'lucide-react'
import { useContext, useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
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
