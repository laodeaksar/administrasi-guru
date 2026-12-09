import { createFileRoute, redirect } from '@tanstack/react-router'

// Halaman akar: arahkan otomatis sesuai status sesi di Router Context
export const Route = createFileRoute('/')({
  beforeLoad: ({ context }) => {
    if (!context.session) {
      throw redirect({ to: '/masuk' })
    }

    throw redirect({ to: '/dasbor' })
  },
})
