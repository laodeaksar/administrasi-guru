import { createFileRoute, redirect } from '@tanstack/react-router'

// Halaman akar: arahkan otomatis sesuai status sesi di Router Context
export const Route = createFileRoute('/')({
  beforeLoad: ({ context }) => {
    if (!context.session) {
      throw redirect({ to: '/masuk' })
    }

    if (context.session.user.mustChangePassword) {
      throw redirect({ to: '/ganti-kata-sandi' })
    }

    throw redirect({ to: '/dasbor' })
  },
})
