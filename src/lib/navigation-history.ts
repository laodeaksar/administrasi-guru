import { sanitizeRedirectPath } from '@/shared/types/auth'

export interface NavigationHistoryEntry {
  pathname: string
  href: string
}

export interface ResolveBackTargetOptions {
  explicitReturnTo?: string
  currentPathname: string
  fallbackTo: string
}

const NAVIGATION_HISTORY_STORAGE_KEY = 'kasiaar:nav-history'
const MAX_NAVIGATION_HISTORY = 50

// Rute autentikasi/penjagaan yang tidak boleh masuk tumpukan riwayat tombol Kembali
const IGNORED_PATHNAMES = new Set(['/', '/masuk', '/ganti-kata-sandi', '/tanpa-akses'])
const CLEAR_HISTORY_PATHNAMES = new Set(['/masuk'])

let entries: NavigationHistoryEntry[] = []
let isHydrated = false
let pendingPopState = false

function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim()
  if (!trimmed) return '/'
  if (trimmed.length > 1 && trimmed.endsWith('/')) {
    return trimmed.slice(0, -1)
  }
  return trimmed
}

function extractPathname(href: string): string {
  const separatorIndex = href.search(/[?#]/)
  const rawPathname = separatorIndex === -1 ? href : href.slice(0, separatorIndex)
  return normalizePathname(rawPathname || '/')
}

function hydrateFromStorage(): void {
  if (typeof window === 'undefined' || isHydrated) return
  isHydrated = true

  try {
    const raw = window.sessionStorage.getItem(NAVIGATION_HISTORY_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return

    const restored: NavigationHistoryEntry[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const candidateHref =
        typeof (item as { href?: unknown }).href === 'string'
          ? sanitizeRedirectPath((item as { href: string }).href, '')
          : ''
      if (!candidateHref) continue
      const candidatePathname = extractPathname(candidateHref)
      if (IGNORED_PATHNAMES.has(candidatePathname)) continue
      restored.push({ pathname: candidatePathname, href: candidateHref })
    }
    entries = restored.slice(-MAX_NAVIGATION_HISTORY)
  } catch {
    entries = []
  }
}

function persistToStorage(): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(NAVIGATION_HISTORY_STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

// Menandai perpindahan rute berikutnya berasal dari tombol Back/Forward bawaan browser
export function markPopStateNavigation(): void {
  if (typeof window === 'undefined') return
  pendingPopState = true
}

// Menghapus seluruh riwayat navigasi internal (misalnya saat keluar atau kembali ke halaman Masuk)
export function clearNavigationHistory(): void {
  entries = []
  isHydrated = true
  pendingPopState = false

  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(NAVIGATION_HISTORY_STORAGE_KEY)
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

// Mencatat kunjungan rute aktif; perubahan filter/pencarian di rute yang sama memperbarui entri teratas
export function recordNavigationVisit(pathname: string, href: string): void {
  if (typeof window === 'undefined') return
  hydrateFromStorage()

  const cleanPathname = normalizePathname(pathname)
  if (CLEAR_HISTORY_PATHNAMES.has(cleanPathname)) {
    clearNavigationHistory()
    return
  }

  if (IGNORED_PATHNAMES.has(cleanPathname)) {
    pendingPopState = false
    return
  }

  const cleanHref = sanitizeRedirectPath(href, cleanPathname)

  if (pendingPopState) {
    pendingPopState = false
    let matchedIndex = -1
    for (let i = entries.length - 2; i >= 0; i -= 1) {
      if (entries[i]?.pathname === cleanPathname) {
        matchedIndex = i
        break
      }
    }
    if (matchedIndex >= 0) {
      entries = entries.slice(0, matchedIndex + 1)
      entries[matchedIndex] = { pathname: cleanPathname, href: cleanHref }
      persistToStorage()
      return
    }
  }

  const topEntry = entries[entries.length - 1]
  if (topEntry && topEntry.pathname === cleanPathname) {
    if (topEntry.href !== cleanHref) {
      entries[entries.length - 1] = { pathname: cleanPathname, href: cleanHref }
      persistToStorage()
    }
    return
  }

  entries.push({ pathname: cleanPathname, href: cleanHref })
  if (entries.length > MAX_NAVIGATION_HISTORY) {
    entries = entries.slice(-MAX_NAVIGATION_HISTORY)
  }
  persistToStorage()
}

// Menentukan alamat tujuan kembali sesuai prioritas:
// 1. Parameter redirect eksplisit pada URL (jika valid dan bukan halaman saat ini)
// 2. Halaman berbeda terakhir yang dikunjungi pengguna di dalam aplikasi
// 3. Halaman induk bawaan (fallbackTo) bila dibuka langsung tanpa riwayat
export function resolveBackTarget({
  explicitReturnTo,
  currentPathname,
  fallbackTo,
}: ResolveBackTargetOptions): string {
  const normalizedCurrent = normalizePathname(currentPathname)
  const safeFallback = sanitizeRedirectPath(fallbackTo, '/dasbor')

  if (explicitReturnTo) {
    const candidate = sanitizeRedirectPath(explicitReturnTo, '')
    if (candidate) {
      const candidatePathname = extractPathname(candidate)
      if (!IGNORED_PATHNAMES.has(candidatePathname) && candidatePathname !== normalizedCurrent) {
        return candidate
      }
    }
  }

  if (typeof window !== 'undefined') {
    hydrateFromStorage()
    for (let i = entries.length - 1; i >= 0; i -= 1) {
      const entry = entries[i]
      if (!entry) continue
      if (entry.pathname !== normalizedCurrent && !IGNORED_PATHNAMES.has(entry.pathname)) {
        return entry.href
      }
    }
  }

  return safeFallback
}

// Mengambil tujuan kembali sekaligus menghapus halaman saat ini dari puncak tumpukan riwayat agar tidak bolak-balik
export function consumeBackTarget(options: ResolveBackTargetOptions): string {
  const targetHref = resolveBackTarget(options)

  if (typeof window !== 'undefined') {
    hydrateFromStorage()
    const normalizedCurrent = normalizePathname(options.currentPathname)
    while (entries.length > 0 && entries[entries.length - 1]?.pathname === normalizedCurrent) {
      entries.pop()
    }

    const targetPathname = extractPathname(targetHref)
    const nextTop = entries[entries.length - 1]
    if (nextTop && nextTop.pathname === targetPathname) {
      entries[entries.length - 1] = { pathname: targetPathname, href: targetHref }
    }

    pendingPopState = false
    persistToStorage()
  }

  return targetHref
}
