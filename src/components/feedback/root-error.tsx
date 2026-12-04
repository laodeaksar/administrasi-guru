import { Link, useRouter } from '@tanstack/react-router'
import { AlertTriangle, Home, RotateCcw } from 'lucide-react'

export interface RootErrorProps {
  reset?: () => void
}

// Halaman ramah saat terjadi error tak terduga dengan tombol pemulihan (reset) dan navigasi beranda
export function RootError({ reset }: RootErrorProps) {
  const router = useRouter()

  const handleRetry = () => {
    reset?.()
    void router.invalidate()
  }

  return (
    <div className="flex min-h-svh items-center justify-center bg-base-200 p-4">
      <div className="w-full max-w-md rounded-box border border-base-300 bg-base-100 p-6 text-center sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-box bg-error/15 text-error">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>

        <h1 className="text-lg font-semibold text-base-content">
          Terjadi kendala saat menampilkan halaman
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-base-content/75">
          Maaf, halaman tidak dapat dimuat seperti biasa. Silakan coba lagi atau kembali ke beranda.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={handleRetry}
            className="btn btn-primary btn-sm min-h-10 gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
          <Link
            to="/"
            onClick={() => reset?.()}
            className="btn btn-outline btn-sm min-h-10 gap-1.5 whitespace-nowrap border-base-300 text-base-content hover:border-base-300 hover:bg-base-200"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
