import { useRouter } from '@tanstack/react-router'
import { AlertTriangle, Home, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { LinkButton } from '@/components/ui/link-button'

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
      <Card padding="lg" className="w-full max-w-md text-center sm:p-8">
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
          <Button variant="primary" size="sm" icon={RotateCcw} onClick={handleRetry}>
            Coba Lagi
          </Button>
          <LinkButton
            to="/"
            variant="outline"
            size="sm"
            icon={Home}
            onClick={() => reset?.()}
          >
            Kembali ke Beranda
          </LinkButton>
        </div>
      </Card>
    </div>
  )
}
