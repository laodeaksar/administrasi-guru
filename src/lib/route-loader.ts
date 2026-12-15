import type { FetchQueryOptions, QueryClient, QueryKey } from '@tanstack/react-query'

// Kunci cache sesi Router Context di React Query (terhubung dengan prefix ['auth'] agar ikut dibersihkan saat login/logout/ganti sandi)
export const ROUTER_SESSION_QUERY_KEY = ['auth', 'router-session'] as const

// Masa simpan cache sesi di memori browser untuk mempercepat perpindahan menu (tetap diverifikasi di server pada setiap panggilan API)
export const ROUTER_SESSION_STALE_TIME_MS = 2 * 60_000

// Masa simpan data opsi referensi yang jarang berubah (kelas, mapel, pengaturan, opsi filter)
export const REFERENCE_QUERY_STALE_TIME_MS = 5 * 60_000

// Menghapus cache sesi di memori browser agar pemanggilan router.invalidate() berikutnya langsung mengambil sesi terbaru dari server
export function resetRouterSessionCache(queryClient: QueryClient): void {
  queryClient.removeQueries({ queryKey: ROUTER_SESSION_QUERY_KEY })
}

// Menyiapkan data halaman secara adaptif:
// - Di server (SSR): menunggu data selesai agar HTML awal langsung terisi lengkap.
// - Di browser (navigasi klik menu): langsung prefetch di latar belakang tanpa menahan perpindahan halaman sehingga skeleton loading langsung muncul.
export function preloadRouteQuery<
  TQueryFnData,
  TError = Error,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>(
  queryClient: QueryClient,
  options: FetchQueryOptions<TQueryFnData, TError, TData, TQueryKey>,
): Promise<TData> | undefined {
  if (typeof window === 'undefined') {
    return queryClient.ensureQueryData(options)
  }

  void queryClient.prefetchQuery(options)
  return undefined
}

// Versi paralel untuk halaman yang memuat beberapa query sekaligus pada route loader
export function preloadRouteQueries(
  queryClient: QueryClient,
  optionsList: ReadonlyArray<FetchQueryOptions<any, any, any, any>>,
): Promise<unknown[]> | undefined {
  if (typeof window === 'undefined') {
    return Promise.all(optionsList.map((options) => queryClient.ensureQueryData(options)))
  }

  for (const options of optionsList) {
    void queryClient.prefetchQuery(options)
  }
  return undefined
}
