import { createFileRoute } from '@tanstack/react-router'
import { apiApp } from '@/server/app'

// Pintu masuk tunggal API Hono di dalam TanStack Start (/api/*)
const handleApiRequest = ({ request }: { request: Request }) => apiApp.fetch(request)

export const Route = createFileRoute('/api/$')({
  server: {
    handlers: {
      GET: handleApiRequest,
      POST: handleApiRequest,
      PUT: handleApiRequest,
      PATCH: handleApiRequest,
      DELETE: handleApiRequest,
      OPTIONS: handleApiRequest,
    },
  },
})
