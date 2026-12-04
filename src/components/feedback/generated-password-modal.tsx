import { AlertTriangle, Check, Copy, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import { USER_ROLE_LABELS } from '@/shared/constants/roles'
import type { GeneratedUserPasswordResult } from '@/shared/types/user-management'

export interface GeneratedPasswordModalProps {
  result: GeneratedUserPasswordResult | null
  mode: 'created' | 'regenerated'
  onClose: () => void
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Lanjut ke fallback teks terseleksi di bawah
    }
  }

  if (typeof document === 'undefined') {
    return false
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()

  try {
    return document.execCommand('copy')
  } finally {
    document.body.removeChild(textarea)
  }
}

// Dialog penampil kata sandi hasil generate server yang hanya muncul satu kali dengan tombol Salin
export function GeneratedPasswordModal({
  result,
  mode,
  onClose,
}: GeneratedPasswordModalProps) {
  const toast = useToast()
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    if (!result) return
    const ok = await copyTextToClipboard(result.generatedPassword)
    if (ok) {
      setCopied(true)
      toast.success('Kata sandi berhasil disalin ke papan klip.', 'Tersalin')
    } else {
      toast.error('Tidak bisa menyalin otomatis. Silakan blok dan salin secara manual.', 'Gagal')
    }
  }

  const handleClose = () => {
    setCopied(false)
    onClose()
  }

  return (
    <Modal
      open={Boolean(result)}
      onClose={handleClose}
      alwaysCentered
      closeOnBackdrop={false}
      closeOnEscape={false}
      hideCloseButton
      title={mode === 'created' ? 'Akun Berhasil Dibuat' : 'Kata Sandi Baru Dibuat'}
      description="Simpan dan bagikan kata sandi ini sekarang sebelum jendela ini ditutup."
      size="md"
      footer={
        <button type="button" onClick={handleClose} className="btn btn-primary min-h-10">
          Saya Sudah Menyalin &amp; Tutup
        </button>
      }
    >
      {result ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-field border border-warning/35 bg-warning/10 px-3.5 py-3 text-xs leading-relaxed text-base-content sm:text-sm"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <span>
              Kata sandi ini hanya ditampilkan <strong>satu kali</strong>. Setelah dialog ditutup,
              kata sandi tidak bisa dilihat lagi. Pemilik akun wajib mengganti kata sandi saat
              login pertama.
            </span>
          </div>

          <dl className="divide-y divide-base-300 rounded-field border border-base-300 bg-base-200/40 px-3.5 text-sm">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-base-content/70">Nama</dt>
              <dd className="font-medium text-base-content">{result.user.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-base-content/70">
                {result.user.role === 'siswa' ? 'NISN' : 'Email'}
              </dt>
              <dd className="font-medium text-base-content">
                {result.user.role === 'siswa' ? (result.user.nisn ?? '-') : result.user.email}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-base-content/70">Peran</dt>
              <dd>
                <Badge variant="primary" size="xs">
                  {USER_ROLE_LABELS[result.user.role]}
                </Badge>
              </dd>
            </div>
          </dl>

          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-base-content/70 uppercase">
              <KeyRound className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Kata Sandi Awal (Tampil Sekali)</span>
            </span>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="flex-1 select-all rounded-field border border-base-300 bg-base-200 px-3.5 py-2.5 font-mono text-base font-semibold tracking-wide text-base-content">
                {result.generatedPassword}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className={`btn min-h-10 gap-1.5 whitespace-nowrap ${
                  copied
                    ? 'btn-success'
                    : 'btn-outline border-base-300 text-base-content hover:bg-base-200'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Salin</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  )
}
