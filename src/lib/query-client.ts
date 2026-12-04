import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { isApiError, isForbiddenError, isUnauthorizedError } from './api-error'

// Handler global untuk error akses (401 -> /masuk, 403 -> /tanpa-akses) sesuai ARCHITECTURE 5.5
export interface GlobalErrorHandlers {
  onUnauthorized?: () => void
  onForbidden?: () => void
}

let activeErrorHandlers: GlobalErrorHandlers = {}

// Didaftarkan sekali di __root agar navigasi terhubung tanpa membuat lib/ bergantung pada routes/
export function registerGlobalErrorHandlers(handlers: GlobalErrorHandlers): () => void {
  activeErrorHandlers = handlers
  return () => {
    activeErrorHandlers = {}
  }
}

// Menangani error akses secara terpusat (dipakai oleh QueryCache, MutationCache, atau pengujian)
export function handleGlobalApiError(error: unknown): boolean {
  if (typeof window === 'undefined') {
    return false
  }

  if (isUnauthorizedError(error)) {
    activeErrorHandlers.onUnauthorized?.()
    return true
  }

  if (isForbiddenError(error)) {
    activeErrorHandlers.onForbidden?.()
    return true
  }

  return false
}

// Membuat QueryClient bawaan dengan kebijakan retry cerdas dan penanganan error global
export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        handleGlobalApiError(error)
      },
    }),
    mutationCache: new MutationCache({
      onError: (error) => {
        handleGlobalApiError(error)
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          // Jangan ulangi permintaan jika error berasal dari klien (401, 403, 404, 422, dll.)
          if (isApiError(error) && error.status >= 400 && error.status < 500) {
            return false
          }
          return failureCount < 1
        },
      },
      mutations: {
        retry: false,
      },
    },
  })
}
