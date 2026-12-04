import { Store } from '@tanstack/react-store'
import { createContext } from 'react'
import { THEME_COOKIE_NAME, THEME_STORAGE_KEY } from '@/shared/constants/roles'
import type { ThemeMode, ThemePreference } from '@/shared/types/common'

// Context nilai tema awal dari cookie SSR agar render pertama di server dan browser selalu identik
export const InitialThemeContext = createContext<ThemePreference>('system')

export interface ThemeState {
  preference: ThemePreference
  resolvedTheme: ThemeMode
}

// Store bersama berbasis TanStack React Store untuk pengaturan tema terang/gelap
export const themeStore = new Store<ThemeState>({
  preference: 'system',
  resolvedTheme: 'light',
})

// Memvalidasi nilai tema dari cookie atau localStorage
export function parseThemePreference(value: string | null | undefined): ThemePreference {
  if (value === 'light' || value === 'dark') {
    return value
  }
  return 'system'
}

// Menentukan tema aktif berdasarkan pilihan manual atau preferensi perangkat
export function resolveThemeMode(preference: ThemePreference): ThemeMode {
  if (preference === 'light' || preference === 'dark') {
    return preference
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  // Bawaan tema saat render di server tanpa pilihan manual adalah terang
  return 'light'
}

// Menyimpan pilihan tema ke atribut HTML, cookie (untuk SSR), dan localStorage
function persistThemeInBrowser(preference: ThemePreference): void {
  if (typeof document === 'undefined') return

  const root = document.documentElement
  if (preference === 'system') {
    root.removeAttribute('data-theme')
    document.cookie = `${THEME_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY)
    } catch {
      // Abaikan jika penyimpanan browser dibatasi
    }
  } else {
    root.setAttribute('data-theme', preference)
    document.cookie = `${THEME_COOKIE_NAME}=${preference}; path=/; max-age=31536000; SameSite=Lax`
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference)
    } catch {
      // Abaikan jika penyimpanan browser dibatasi
    }
  }
}

// Menyelaraskan store awal dengan cookie yang dibaca server (SSR) agar tidak berkedip
export function hydrateThemeStore(serverPreference: ThemePreference): void {
  let effectivePreference = serverPreference

  if (typeof window !== 'undefined' && effectivePreference === 'system') {
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
      if (stored === 'light' || stored === 'dark') {
        effectivePreference = stored
        persistThemeInBrowser(stored)
      }
    } catch {
      // Abaikan jika penyimpanan browser tidak tersedia
    }
  }

  themeStore.setState(() => ({
    preference: effectivePreference,
    resolvedTheme: resolveThemeMode(effectivePreference),
  }))
}

// Mengubah pilihan tema secara eksplisit (light, dark, atau system)
export function setThemePreference(preference: ThemePreference): void {
  persistThemeInBrowser(preference)
  themeStore.setState(() => ({
    preference,
    resolvedTheme: resolveThemeMode(preference),
  }))
}

// Membalik tema antara terang dan gelap saat tombol ThemeToggle ditekan
export function toggleTheme(): void {
  const currentResolved = themeStore.state.resolvedTheme
  const nextTheme: ThemeMode = currentResolved === 'dark' ? 'light' : 'dark'
  setThemePreference(nextTheme)
}

// Memantau perubahan mode gelap perangkat saat pengguna memakai mode mengikuti perangkat
export function subscribeToSystemTheme(): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  const handleChange = () => {
    if (themeStore.state.preference === 'system') {
      themeStore.setState((prev) => ({
        ...prev,
        resolvedTheme: mediaQuery.matches ? 'dark' : 'light',
      }))
    }
  }

  mediaQuery.addEventListener('change', handleChange)
  return () => mediaQuery.removeEventListener('change', handleChange)
}

// Skrip kecil sinkron di <head> sebagai pengaman tambahan agar tema manual tidak pernah berkedip
export function getThemeAntiFlickerScript(): string {
  return `(function(){try{var c=document.cookie.match(/(?:^|;\\s*)${THEME_COOKIE_NAME}=(light|dark)(?:;|$)/);var t=c?c[1]:localStorage.getItem('${THEME_STORAGE_KEY}');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`
}
