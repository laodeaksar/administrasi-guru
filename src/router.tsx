import { createRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { createQueryClient } from '@/lib/query-client'
import { routeTree } from './routeTree.gen'

// Membuat instance TanStack Router yang terhubung dengan QueryClient dan session context
export function getRouter() {
  const queryClient = createQueryClient()

  const router = createRouter({
    routeTree,
    context: {
      queryClient,
      session: null,
    },
    // Nonaktifkan preload saat hover kursor agar lintasan kursor di sidebar tidak memicu lonjakan permintaan API & database
    defaultPreload: false,
    scrollRestoration: true,
  })

  setupRouterSsrQueryIntegration({
    router,
    queryClient,
  })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
