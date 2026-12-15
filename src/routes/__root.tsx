import { type QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  useNavigate,
  useRouter,
  useRouterState,
} from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { FileQuestion, Home } from 'lucide-react'
import { type ReactNode, useEffect, useRef } from 'react'
import { ConfirmProvider } from '@/components/feedback/confirm-dialog'
import { RootError } from '@/components/feedback/root-error'
import { EmptyState } from '@/components/ui/empty-state'
import { LinkButton } from '@/components/ui/link-button'
import { ToastProvider, useToast } from '@/components/ui/toast'
import {
  clearNavigationHistory,
  markPopStateNavigation,
  recordNavigationVisit,
} from '@/lib/navigation-history'
import { registerGlobalErrorHandlers } from '@/lib/query-client'
import {
  ROUTER_SESSION_QUERY_KEY,
  ROUTER_SESSION_STALE_TIME_MS,
  resetRouterSessionCache,
} from '@/lib/route-loader'
import {
  getThemeAntiFlickerScript,
  hydrateThemeStore,
  InitialThemeContext,
  parseThemePreference,
  subscribeToSystemTheme,
  themeStore,
} from '@/lib/theme-store'
import { THEME_COOKIE_NAME } from '@/shared/constants/roles'
import type { AuthSession } from '@/shared/types/auth'
import type { ThemePreference } from '@/shared/types/common'
import appCss from '@/styles/app.css?url'

// Context bersama yang disediakan sekali di akar aplikasi (queryClient + session)
export interface RouterContext {
  queryClient: QueryClient
  session: AuthSession | null
}

interface RootLoaderData {
  initialTheme?: ThemePreference
}

// Membaca cookie pilihan tema langsung di server saat SSR agar HTML awal langsung memakai tema yang benar
const getInitialThemeFromCookie = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ThemePreference> => {
    const { getCookie } = await import('@tanstack/react-start/server')
    const cookieValue = getCookie(THEME_COOKIE_NAME)
    return parseThemePreference(cookieValue)
  },
)

// Mengambil sesi aktif sekali saat SSR atau saat cache sesi di browser belum tersedia/dibersihkan
const getSessionForRouterContext = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AuthSession | null> => {
    const { getRequest } = await import('@tanstack/react-start/server')
    const { getServerSessionFromHeaders } = await import('@/server/auth')
    const request = getRequest()
    return getServerSessionFromHeaders(request.headers, { disableCookieCache: true })
  },
)

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: async ({ context }) => {
    // Di browser, pakai cache sesi memori (2 menit) agar perpindahan menu instan tanpa memblokir jaringan;
    // otorisasi tetap diperiksa ulang penuh di server pada setiap permintaan API.
    const session = await context.queryClient.ensureQueryData({
      queryKey: ROUTER_SESSION_QUERY_KEY,
      queryFn: () => getSessionForRouterContext(),
      staleTime: typeof window === 'undefined' ? 0 : ROUTER_SESSION_STALE_TIME_MS,
      gcTime: 5 * 60_000,
      revalidateIfStale: true,
    })
    return { session }
  },
  // Tema awal cukup dibaca dari cookie server saat SSR; di browser langsung baca dari store tanpa memanggil server lagi
  staleTime: Number.POSITIVE_INFINITY,
  loader: async () => {
    if (typeof window !== 'undefined') {
      return { initialTheme: themeStore.state.preference }
    }
    const initialTheme = await getInitialThemeFromCookie()
    return { initialTheme }
  },
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content:
          'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content',
      },
      { title: 'Kasiaar — Administrasi Guru' },
      {
        name: 'description',
        content:
          'Aplikasi web administrasi guru untuk jurnal mengajar, presensi, dan nilai siswa mengacu pada Kurikulum Merdeka.',
      },
      { property: 'og:title', content: 'Kasiaar — Administrasi Guru' },
      {
        property: 'og:description',
        content:
          'Aplikasi web administrasi guru untuk jurnal mengajar, presensi, dan nilai siswa mengacu pada Kurikulum Merdeka.',
      },
      { property: 'og:type', content: 'website' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
      },
    ],
    scripts: [
      {
        children: getThemeAntiFlickerScript(),
      },
    ],
  }),
  shellComponent: RootDocument,
  component: RootRouteComponent,
  errorComponent: ({ reset }) => <RootError reset={reset} />,
  notFoundComponent: () => <RootNotFound />,
})

// Kerangka dokumen HTML utama yang selalu membungkus halaman normal, halaman error, maupun halaman 404
function RootDocument({ children }: { children: ReactNode }) {
  // Baca tema awal secara aman dari root match agar tidak ikut error bila loader gagal
  const initialTheme = useRouterState({
    select: (state) => {
      const rootLoaderData = state.matches[0]?.loaderData as RootLoaderData | undefined
      return rootLoaderData?.initialTheme ?? 'system'
    },
  })

  // Sinkronkan store tema dengan nilai cookie SSR dan pantau perubahan tema perangkat
  useEffect(() => {
    hydrateThemeStore(initialTheme)
    return subscribeToSystemTheme()
  }, [initialTheme])

  // Atribut data-theme hanya diisi jika pengguna memilih tema manual; jika 'system', biarkan kosong agar mengikuti perangkat
  const htmlThemeAttr = initialTheme === 'system' ? undefined : initialTheme

  return (
    <html lang="id" data-theme={htmlThemeAttr} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-svh bg-base-200 text-base-content">
        <InitialThemeContext.Provider value={initialTheme}>
          <ToastProvider>
            <ConfirmProvider>{children}</ConfirmProvider>
          </ToastProvider>
        </InitialThemeContext.Provider>
        <Scripts />
      </body>
    </html>
  )
}

// Komponen rute utama yang merender isi halaman aktif serta menghubungkan penanganan error akses global
function RootRouteComponent() {
  const router = useRouter()
  const navigate = useNavigate()
  const toast = useToast()
  const { queryClient } = Route.useRouteContext()
  const currentPathname = useRouterState({ select: (state) => state.location.pathname })
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const lastUnauthorizedAtRef = useRef(0)

  // Pantau tombol Back/Forward browser agar tumpukan riwayat internal tetap sinkron
  useEffect(() => {
    const handlePopState = () => {
      markPopStateNavigation()
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  // Catat setiap perpindahan halaman aktif ke tumpukan riwayat navigasi internal
  useEffect(() => {
    recordNavigationVisit(currentPathname, currentHref)
  }, [currentPathname, currentHref])

  // Hubungkan penanganan error akses global QueryClient (401 -> toast + /masuk, 403 -> /tanpa-akses)
  useEffect(() => {
    return registerGlobalErrorHandlers({
      onUnauthorized: () => {
        if (currentPathname === '/masuk') {
          return
        }

        const now = Date.now()
        if (now - lastUnauthorizedAtRef.current < 2000) {
          return
        }
        lastUnauthorizedAtRef.current = now

        clearNavigationHistory()
        resetRouterSessionCache(queryClient)
        queryClient.clear()
        toast.warning('Sesi Anda telah berakhir. Silakan masuk kembali.', 'Sesi Berakhir')
        void router.invalidate().finally(() => {
          void navigate({
            to: '/masuk',
            search: { redirect: currentHref },
            replace: true,
          })
        })
      },
      onForbidden: () => {
        if (currentPathname !== '/tanpa-akses') {
          void navigate({ to: '/tanpa-akses' })
        }
      },
    })
  }, [navigate, router, toast, queryClient, currentPathname, currentHref])

  return <Outlet />
}

// Halaman 404 ketika alamat tidak ditemukan
function RootNotFound() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-base-200 p-4">
      <div className="w-full max-w-md">
        <EmptyState
          icon={FileQuestion}
          title="Halaman tidak ditemukan"
          description="Alamat yang Anda buka tidak tersedia atau sedang tidak aktif."
          action={
            <LinkButton to="/" variant="primary" size="sm" icon={Home}>
              Kembali ke Beranda
            </LinkButton>
          }
        />
      </div>
    </div>
  )
}
