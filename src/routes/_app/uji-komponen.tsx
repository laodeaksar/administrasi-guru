import { useForm } from '@tanstack/react-form'
import { createFileRoute, notFound } from '@tanstack/react-router'
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  Download,
  Info,
  Layers,
  Lock,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { z } from 'zod'
import { RootError } from '@/components/feedback/root-error'
import {
  DateField,
  NumberField,
  PasswordRequirementsPopover,
  PasswordStrengthIndicator,
  SelectField,
  SubmitButton,
  TextField,
} from '@/components/form'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState, type LoadingStateVariant } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { PageHeader } from '@/components/ui/page-header'
import { SearchInput } from '@/components/ui/search-input'
import { type TabItem, Tabs } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import { useConfirm } from '@/hooks/use-confirm'
import { ApiError } from '@/lib/api-error'
import { formatDate, formatDateTime, formatNumber, formatPercent } from '@/lib/format'
import { handleGlobalApiError } from '@/lib/query-client'
import { passwordSchema } from '@/shared/schemas/password'
import { createTableSearchSchema } from '@/shared/schemas/table-search'
import type { TableSearchParams } from '@/shared/types/common'

// Skema parameter URL untuk DataTable di halaman uji (nilai rusak otomatis diganti nilai bawaan)
const testTableSearchSchema = createTableSearchSchema({ pageSize: 5 })

export const Route = createFileRoute('/_app/uji-komponen')({
  beforeLoad: () => {
    // Halaman uji sementara hanya aktif saat pengembangan (DEV)
    if (!import.meta.env.DEV) {
      throw notFound()
    }
  },
  validateSearch: testTableSearchSchema,
  component: ComponentShowcaseRoute,
})

// Data contoh khusus halaman uji sementara (bukan data database; akan dihapus di Tahap 8)
interface SampleRow {
  id: string
  studentName: string
  className: string
  attendanceRate: number
  score: number
  updatedAt: string
}

const SAMPLE_ROWS: SampleRow[] = [
  { id: '1', studentName: 'Ahmad Fauzi', className: 'VII-A', attendanceRate: 96.5, score: 88, updatedAt: '2026-11-28' },
  { id: '2', studentName: 'Siti Rahmawati', className: 'VII-A', attendanceRate: 100, score: 94, updatedAt: '2026-11-29' },
  { id: '3', studentName: 'Budi Santoso', className: 'VII-B', attendanceRate: 84.2, score: 79, updatedAt: '2026-11-25' },
  { id: '4', studentName: 'Dewi Lestari', className: 'VII-B', attendanceRate: 92, score: 91, updatedAt: '2026-11-30' },
  { id: '5', studentName: 'Rizky Pratama', className: 'VIII-A', attendanceRate: 78.5, score: 75, updatedAt: '2026-11-21' },
  { id: '6', studentName: 'Nadia Putri', className: 'VIII-A', attendanceRate: 95, score: 89.5, updatedAt: '2026-12-01' },
  { id: '7', studentName: 'Fajar Nugroho', className: 'VIII-B', attendanceRate: 88.9, score: 82, updatedAt: '2026-11-27' },
  { id: '8', studentName: 'Aulia Azzahra', className: 'VIII-B', attendanceRate: 97.5, score: 93, updatedAt: '2026-12-02' },
  { id: '9', studentName: 'Dimas Saputra', className: 'IX-A', attendanceRate: 81, score: 77, updatedAt: '2026-11-24' },
  { id: '10', studentName: 'Intan Permata', className: 'IX-A', attendanceRate: 94.4, score: 90, updatedAt: '2026-12-02' },
  { id: '11', studentName: 'Hendra Wijaya', className: 'IX-B', attendanceRate: 89.5, score: 85, updatedAt: '2026-11-26' },
  { id: '12', studentName: 'Kartika Sari', className: 'IX-B', attendanceRate: 100, score: 96, updatedAt: '2026-12-03' },
]

// Skema Zod untuk formulir pengujian komponen form dan kata sandi
const demoFormSchema = z.object({
  fullName: z.string().trim().min(3, 'Nama minimal 3 karakter'),
  score: z.union([
    z.number().min(0, 'Nilai minimal 0').max(100, 'Nilai maksimal 100'),
    z.literal('').refine(() => false, 'Nilai wajib diisi'),
  ]),
  sessionDate: z.string().min(1, 'Tanggal wajib dipilih'),
  subject: z.string().min(1, 'Mata pelajaran wajib dipilih'),
  password: passwordSchema,
})

const SUBJECT_OPTIONS = [
  { value: 'matematika', label: 'Matematika' },
  { value: 'bahasa-indonesia', label: 'Bahasa Indonesia' },
  { value: 'ipa', label: 'Ilmu Pengetahuan Alam (IPA)' },
  { value: 'ips', label: 'Ilmu Pengetahuan Sosial (IPS)' },
] as const

const LOADING_VARIANT_TABS: ReadonlyArray<TabItem<LoadingStateVariant>> = [
  { value: 'table', label: 'Tabel' },
  { value: 'card', label: 'Kartu' },
  { value: 'form', label: 'Form' },
  { value: 'list', label: 'Daftar' },
]

function ComponentShowcaseRoute() {
  const searchState = Route.useSearch()
  const navigate = Route.useNavigate()
  const toast = useToast()
  const confirm = useConfirm()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalNoteTitle, setModalNoteTitle] = useState('')
  const [modalNoteClass, setModalNoteClass] = useState('')
  const [modalNoteBody, setModalNoteBody] = useState('')
  const [simulateTableLoading, setSimulateTableLoading] = useState(false)
  const [simulateTableEmpty, setSimulateTableEmpty] = useState(false)
  const [loadingVariant, setLoadingVariant] = useState<LoadingStateVariant>('table')
  const [passwordFocused, setPasswordFocused] = useState(false)
  const [standaloneSearch, setStandaloneSearch] = useState('')
  const [lastFormSubmit, setLastFormSubmit] = useState<string | null>(null)
  const [simulateRootError, setSimulateRootError] = useState(false)

  const handleSearchStateChange = (next: TableSearchParams) => {
    void navigate({
      search: next,
      replace: true,
    })
  }

  const columns = useMemo<DataTableColumnDef<SampleRow>[]>(
    () => [
      {
        accessorKey: 'studentName',
        header: 'Nama Siswa',
        cell: (info) => <span className="font-medium">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'className',
        header: 'Kelas',
      },
      {
        accessorKey: 'attendanceRate',
        header: 'Kehadiran',
        meta: { align: 'right', numeric: true },
        cell: (info) => formatPercent(Number(info.getValue())),
      },
      {
        accessorKey: 'score',
        header: 'Nilai',
        meta: { align: 'right', numeric: true },
        cell: (info) => formatNumber(Number(info.getValue()), 1),
      },
      {
        accessorKey: 'updatedAt',
        header: 'Pembaruan',
        meta: { align: 'right', numeric: true },
        cell: (info) => formatDate(String(info.getValue()), 'medium'),
      },
    ],
    [],
  )

  const demoForm = useForm({
    defaultValues: {
      fullName: '',
      score: '' as number | '',
      sessionDate: '2026-12-03',
      subject: '',
      password: '',
    },
    validators: {
      onSubmit: demoFormSchema,
    },
    onSubmit: async ({ value }) => {
      // Simulasi jeda simpan agar terlihat tombol kirim nonaktif saat proses berjalan
      await new Promise((resolve) => setTimeout(resolve, 800))
      setLastFormSubmit(
        `${value.fullName} · Nilai ${formatNumber(Number(value.score), 1)} · ${formatDate(value.sessionDate, 'long')}`,
      )
      toast.success('Data formulir uji berhasil divalidasi dan disimulasikan.', 'Berhasil')
    },
  })

  const handleConfirmTest = async (variant: 'danger' | 'warning' | 'info') => {
    const configMap = {
      danger: {
        title: 'Hapus data uji ini?',
        description: 'Tindakan ini hanya simulasi. Di fitur nyata, data yang dihapus tidak dapat dikembalikan.',
        confirmLabel: 'Ya, Hapus',
      },
      warning: {
        title: 'Perubahan belum disimpan',
        description: 'Apakah Anda yakin ingin melanjutkan proses ini dengan perubahan yang ada?',
        confirmLabel: 'Tetap Lanjutkan',
      },
      info: {
        title: 'Konfirmasi tindakan',
        description: 'Dialog konfirmasi selalu tampil di tengah layar baik di HP maupun desktop.',
        confirmLabel: 'Ya, Mengerti',
      },
    }

    const accepted = await confirm({
      variant,
      ...configMap[variant],
    })

    if (accepted) {
      toast.success(`Konfirmasi (${variant}) disetujui oleh pengguna.`)
    } else {
      toast.info(`Konfirmasi (${variant}) dibatalkan.`)
    }
  }

  // Tampilkan pratinjau penuh RootError tanpa melempar error konsol palsu saat pengujian
  if (simulateRootError) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-base-200">
        <RootError
          reset={() => {
            setSimulateRootError(false)
            toast.success('Tampilan berhasil dipulihkan dari halaman error.', 'Pulih')
          }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-8 pb-8">
      {/* 1. PageHeader dan HeaderButton */}
      <PageHeader
        title="Halaman Uji Komponen (Tahap 1)"
        description="Halaman sementara khusus pengembangan untuk memeriksa semua komponen bersama di mode terang/gelap serta layar HP dan desktop."
        actions={
          <>
            <HeaderButton
              variant="outline"
              icon={Download}
              onClick={() => toast.info('Contoh aksi sekunder dari HeaderButton.')}
            >
              Unduh Contoh
            </HeaderButton>
            <HeaderButton
              variant="primary"
              icon={Plus}
              onClick={() => setIsModalOpen(true)}
            >
              Buka Modal
            </HeaderButton>
          </>
        }
      />

      {/* 2. Tema & Palet Warna */}
      <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-base-content">
              1. Tema Tampilan (Terang &amp; Gelap)
            </h2>
            <p className="text-sm text-base-content/70">
              Seluruh warna diambil dari <code className="rounded bg-base-200 px-1.5 py-0.5 text-xs">theme.css</code> tanpa warna yang ditulis langsung.
            </p>
          </div>
          <ThemeToggle showLabel />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          <div className="rounded-field bg-primary p-3 text-xs font-medium text-primary-content">
            Primary
          </div>
          <div className="rounded-field bg-secondary p-3 text-xs font-medium text-secondary-content">
            Secondary
          </div>
          <div className="rounded-field bg-accent p-3 text-xs font-medium text-accent-content">
            Accent
          </div>
          <div className="rounded-field bg-info p-3 text-xs font-medium text-info-content">
            Info
          </div>
          <div className="rounded-field bg-success p-3 text-xs font-medium text-success-content">
            Success
          </div>
          <div className="rounded-field bg-warning p-3 text-xs font-medium text-warning-content">
            Warning
          </div>
          <div className="rounded-field bg-error p-3 text-xs font-medium text-error-content">
            Error
          </div>
        </div>

        <div className="space-y-4 border-t border-base-300 pt-4">
          <div>
            <h3 className="text-sm font-semibold text-base-content">
              Badge Lembut (badge-soft · bawaan badge-sm)
            </h3>
            <p className="text-xs text-base-content/70">
              Komponen penanda status dengan warna lembut dari tema, mendukung ikon opsional di sisi kiri dan pilihan ukuran.
            </p>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-base-content/70">
                Semua Varian Warna Tema
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">Neutral</Badge>
                <Badge variant="primary">Primary</Badge>
                <Badge variant="secondary">Secondary</Badge>
                <Badge variant="accent">Accent</Badge>
                <Badge variant="info">Info</Badge>
                <Badge variant="success">Success</Badge>
                <Badge variant="warning">Warning</Badge>
                <Badge variant="error">Error</Badge>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-base-content/70">
                Contoh Status dengan Ikon Opsional
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="success" icon={CheckCircle2}>
                  Hadir
                </Badge>
                <Badge variant="warning" icon={AlertTriangle}>
                  Sakit
                </Badge>
                <Badge variant="info" icon={Info}>
                  Izin
                </Badge>
                <Badge variant="error" icon={XCircle}>
                  Alpha
                </Badge>
                <Badge variant="primary" icon={UserCheck}>
                  Wali Kelas
                </Badge>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-base-content/70">
                Perbandingan Ukuran
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary" size="xs">
                  Ukuran xs
                </Badge>
                <Badge variant="primary" size="sm">
                  Ukuran sm (Bawaan)
                </Badge>
                <Badge variant="primary" size="md">
                  Ukuran md
                </Badge>
                <Badge variant="primary" size="lg">
                  Ukuran lg
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Modal, Toast, dan Dialog Konfirmasi */}
      <section className="space-y-5 rounded-box border border-base-300 bg-base-100 p-5">
        <div>
          <h2 className="text-base font-semibold text-base-content">
            2. Modal, Toast, dan Dialog Konfirmasi
          </h2>
          <p className="text-sm text-base-content/70">
            Uji posisi Modal (bawah di HP, tengah di desktop), Toast di atas Modal, dan Konfirmasi yang selalu di tengah.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="space-y-2.5 border-t border-base-300 pt-3 md:border-t-0 md:pt-0">
            <h3 className="text-sm font-semibold text-base-content">Modal (Ramah Keyboard HP)</h3>
            <p className="text-xs text-base-content/70">
              Ketuk kolom ketik di dalam Modal lewat HP untuk melihat tombol aksi duduk rapat di atas keyboard, usap gagang atas ke bawah untuk menutup, atau uji Toast di atas Modal.
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="btn btn-primary btn-sm min-h-10 gap-2"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Buka Modal Uji</span>
            </button>
          </div>

          <div className="space-y-2.5 border-t border-base-300 pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-5">
            <h3 className="text-sm font-semibold text-base-content">Toast (Notifikasi)</h3>
            <p className="text-xs text-base-content/70">
              HP: tengah atas · Desktop: pojok kanan atas.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => toast.success('Data berhasil disimpan.', 'Berhasil')}
                className="btn btn-success btn-xs min-h-9 gap-1.5"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Berhasil</span>
              </button>
              <button
                type="button"
                onClick={() => toast.error('Gagal menyimpan data ke server.', 'Gagal')}
                className="btn btn-error btn-xs min-h-9 gap-1.5"
              >
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gagal</span>
              </button>
              <button
                type="button"
                onClick={() => toast.warning('Total bobot belum mencapai 100%.', 'Perhatian')}
                className="btn btn-warning btn-xs min-h-9 gap-1.5"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Peringatan</span>
              </button>
              <button
                type="button"
                onClick={() => toast.info('Perubahan tema tersimpan di browser.', 'Info')}
                className="btn btn-info btn-xs min-h-9 gap-1.5"
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Info</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-base-300 pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-5">
            <h3 className="text-sm font-semibold text-base-content">useConfirm (3 Kondisi)</h3>
            <p className="text-xs text-base-content/70">
              Selalu tampil di tengah layar di HP maupun desktop.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleConfirmTest('danger')}
                className="btn btn-error btn-xs min-h-9 gap-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Data</span>
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmTest('warning')}
                className="btn btn-warning btn-xs min-h-9 gap-1.5"
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Peringatan</span>
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmTest('info')}
                className="btn btn-outline btn-xs min-h-9 gap-1.5 border-base-300 text-base-content"
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Konfirmasi Biasa</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. DataTable dengan sinkronisasi URL */}
      <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-base-content">
              3. DataTable (Tersambung ke URL)
            </h2>
            <p className="text-sm text-base-content/70">
              Coba cari, klik judul kolom untuk mengurutkan, atau pindah halaman — perhatikan alamat URL ikut berubah dan tetap sama saat halaman dimuat ulang.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSimulateTableLoading((prev) => !prev)
                setSimulateTableEmpty(false)
              }}
              className={`btn btn-xs min-h-9 ${
                simulateTableLoading
                  ? 'btn-primary'
                  : 'btn-outline border-base-300 text-base-content'
              }`}
            >
              {simulateTableLoading ? 'Matikan Loading' : 'Simulasi Loading'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSimulateTableEmpty((prev) => !prev)
                setSimulateTableLoading(false)
              }}
              className={`btn btn-xs min-h-9 ${
                simulateTableEmpty
                  ? 'btn-primary'
                  : 'btn-outline border-base-300 text-base-content'
              }`}
            >
              {simulateTableEmpty ? 'Tampilkan Data' : 'Simulasi Kosong'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-b border-base-300 pb-4 sm:grid-cols-2">
          <div className="space-y-1">
            <span className="text-xs font-medium text-base-content/75">
              SearchInput mandiri (input-sm)
            </span>
            <SearchInput
              value={standaloneSearch}
              onChange={setStandaloneSearch}
              placeholder="Ketik untuk melihat tombol hapus (X)..."
            />
          </div>
          <div className="space-y-1">
            <span className="text-xs font-medium text-base-content/75">
              SearchInput nonaktif
            </span>
            <SearchInput
              value="Tidak dapat diubah"
              onChange={() => {}}
              disabled
            />
          </div>
        </div>

        <DataTable
          data={simulateTableEmpty ? [] : SAMPLE_ROWS}
          columns={columns}
          searchState={searchState}
          onSearchStateChange={handleSearchStateChange}
          isLoading={simulateTableLoading}
          searchPlaceholder="Cari nama siswa atau kelas..."
          emptyTitle="Belum ada data contoh"
          emptyDescription="Ini adalah tampilan EmptyState otomatis saat tabel tidak memiliki data."
          emptyAction={
            <button
              type="button"
              onClick={() => setSimulateTableEmpty(false)}
              className="btn btn-primary btn-sm"
            >
              Tampilkan Data Contoh
            </button>
          }
        />
      </section>

      {/* 5. Form Fields (TanStack React Form + Zod) & Komponen Kata Sandi */}
      <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-5">
        <div>
          <h2 className="text-base font-semibold text-base-content">
            4. Form Fields &amp; Komponen Kata Sandi
          </h2>
          <p className="text-sm text-base-content/70">
            Terhubung ke TanStack React Form dan validasi Zod. Klik kolom Kata Sandi dan ketik untuk melihat daftar syarat berubah dari bulat kosong ke bulat bercentang hijau serta batang kekuatan kata sandi.
          </p>
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void demoForm.handleSubmit()
          }}
          className="space-y-4"
          noValidate
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <demoForm.Field name="fullName">
              {(field) => (
                <TextField
                  field={field}
                  label="Nama Lengkap"
                  placeholder="Contoh: Rina Kusuma"
                  helperText="Minimal 3 karakter"
                  required
                />
              )}
            </demoForm.Field>

            <demoForm.Field name="score">
              {(field) => (
                <NumberField
                  field={field}
                  label="Nilai Uji (0–100)"
                  placeholder="Masukkan angka 0 sampai 100"
                  min={0}
                  max={100}
                  required
                />
              )}
            </demoForm.Field>

            <demoForm.Field name="sessionDate">
              {(field) => (
                <DateField
                  field={field}
                  label="Tanggal Pertemuan"
                  required
                />
              )}
            </demoForm.Field>

            <demoForm.Field name="subject">
              {(field) => (
                <SelectField
                  field={field}
                  label="Mata Pelajaran"
                  options={SUBJECT_OPTIONS}
                  placeholder="Pilih mata pelajaran..."
                  required
                />
              )}
            </demoForm.Field>
          </div>

          {/* Kolom kata sandi dengan PasswordRequirementsPopover di atas input dan PasswordStrengthIndicator di bawah */}
          <demoForm.Field name="password">
            {(field) => (
              <div className="max-w-md">
                <div className="relative">
                  <PasswordRequirementsPopover
                    password={field.state.value}
                    open={passwordFocused}
                  />
                  <TextField
                    field={field}
                    type="password"
                    label="Kata Sandi Baru"
                    placeholder="Ketik kata sandi untuk melihat syarat & kekuatan"
                    autoComplete="new-password"
                    required
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                  />
                </div>
                <PasswordStrengthIndicator password={field.state.value} />
              </div>
            )}
          </demoForm.Field>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-base-300 pt-4">
            <div className="text-xs text-base-content/70">
              {lastFormSubmit ? (
                <span>Pengiriman terakhir: {lastFormSubmit}</span>
              ) : (
                <span>Tekan Simpan untuk menguji validasi dan status nonaktif saat mengirim.</span>
              )}
            </div>

            <demoForm.Subscribe selector={(state) => state.isSubmitting}>
              {(isSubmitting) => (
                <SubmitButton isSubmitting={isSubmitting} icon={Save}>
                  Simpan Contoh
                </SubmitButton>
              )}
            </demoForm.Subscribe>
          </div>
        </form>
      </section>

      {/* 6. EmptyState & LoadingState */}
      <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-base-content">
              5. EmptyState &amp; LoadingState (Skeleton)
            </h2>
            <p className="text-sm text-base-content/70">
              Varian kerangka memuat standar yang dipakai saat React Query mengambil data.
            </p>
          </div>

          <Tabs
            items={LOADING_VARIANT_TABS}
            value={loadingVariant}
            onChange={setLoadingVariant}
            ariaLabel="Pilih tampilan skeleton"
          />
        </div>

        <LoadingState variant={loadingVariant} rows={3} columns={4} />

        <div className="pt-2">
          <EmptyState
            icon={BookOpen}
            title="Belum ada jurnal mengajar"
            description="Contoh tampilan EmptyState dengan ikon, pesan singkat, dan tombol aksi."
            action={
              <button
                type="button"
                onClick={() => toast.info('Tombol aksi dari EmptyState ditekan.')}
                className="btn btn-primary btn-sm gap-2"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Data Pertama</span>
              </button>
            }
            compact
          />
        </div>
      </section>

      {/* 7. Fungsi bantu lib/ dan penanganan error global */}
      <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-5">
        <div>
          <h2 className="text-base font-semibold text-base-content">
            6. Fungsi Bantu (lib/) &amp; Penanganan Error Global
          </h2>
          <p className="text-sm text-base-content/70">
            Format tanggal, persen, serta uji pengalihan otomatis saat server membalas 401 (belum login) atau 403 (tidak berhak).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2 rounded-field border border-base-300 bg-base-200/40 p-4 text-sm">
            <h3 className="font-semibold text-base-content">Contoh Format Tanggal &amp; Persen</h3>
            <dl className="space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-base-content/70">formatDate (short):</dt>
                <dd className="font-medium tabular-nums">{formatDate('2026-12-03', 'short')}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-base-content/70">formatDate (long):</dt>
                <dd className="font-medium">{formatDate('2026-12-03', 'long')}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-base-content/70">formatDate (full):</dt>
                <dd className="font-medium">{formatDate('2026-12-03', 'full')}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-base-content/70">formatDateTime:</dt>
                <dd className="font-medium tabular-nums">{formatDateTime('2026-12-03T08:30:00')}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-base-content/70">formatPercent (87.5):</dt>
                <dd className="font-medium tabular-nums">{formatPercent(87.5)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-base-content/70">formatPercent (rasio 0.923):</dt>
                <dd className="font-medium tabular-nums">
                  {formatPercent(0.923, { fromRatio: true })}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-field border border-base-300 bg-base-200/40 p-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-base-content">
                Uji Error Global (QueryClient)
              </h3>
              <p className="text-xs leading-relaxed text-base-content/70">
                Menekan tombol di bawah memicu handler global yang sama seperti saat permintaan server gagal dengan status 401 atau 403.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  handleGlobalApiError(
                    new ApiError({
                      status: 401,
                      code: 'UNAUTHORIZED',
                      message: 'Sesi belum masuk.',
                    }),
                  )
                }
                className="btn btn-outline btn-sm gap-1.5 border-base-300 text-base-content"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Simulasi 401 (/masuk)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleGlobalApiError(
                    new ApiError({
                      status: 403,
                      code: 'FORBIDDEN',
                      message: 'Akses ditolak.',
                    }),
                  )
                }
                className="btn btn-outline btn-sm gap-1.5 border-base-300 text-base-content"
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span>Simulasi 403 (/tanpa-akses)</span>
              </button>
              <button
                type="button"
                onClick={() => setSimulateRootError(true)}
                className="btn btn-error btn-outline btn-sm gap-1.5"
              >
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <span>Simulasi Error Halaman</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Modal Uji ramah keyboard virtual HP, gestur usap ke bawah, dan lapisan Toast */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Uji Modal Ramah Keyboard HP"
        description="Di HP, ketuk kolom ketik agar tombol aksi otomatis naik di atas keyboard, atau usap gagang atas ke bawah untuk menutup."
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="btn btn-outline min-h-11 border-base-300 text-base-content sm:min-h-10"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                const summary = modalNoteTitle.trim()
                  ? `Catatan "${modalNoteTitle.trim()}" siap disimpan.`
                  : 'Toast tampil jelas di atas Modal bahkan saat keyboard aktif!'
                toast.success(summary, 'Uji CTA & Lapisan Toast')
              }}
              className="btn btn-primary min-h-11 gap-2 sm:min-h-10"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span>Simpan &amp; Uji Toast</span>
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="rounded-field border border-base-300 bg-base-200/50 px-3 py-2.5 text-xs leading-relaxed text-base-content/80">
            Ketuk salah satu kolom di bawah pada HP (iOS/Android) untuk melihat tombol{' '}
            <strong>Tutup</strong> dan <strong>Simpan &amp; Uji Toast</strong> selalu menempel tepat
            di atas papan ketik virtual.
          </p>

          <div className="space-y-1.5">
            <label htmlFor="modal-uji-judul" className="block text-sm font-medium text-base-content">
              Judul Catatan Mengajar
            </label>
            <input
              id="modal-uji-judul"
              type="text"
              value={modalNoteTitle}
              onChange={(event) => setModalNoteTitle(event.target.value)}
              placeholder="Contoh: Persamaan Linear Satu Variabel"
              className="input input-bordered w-full border-base-300 bg-base-100 text-base-content focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="modal-uji-kelas" className="block text-sm font-medium text-base-content">
              Kelas &amp; Pertemuan
            </label>
            <input
              id="modal-uji-kelas"
              type="text"
              value={modalNoteClass}
              onChange={(event) => setModalNoteClass(event.target.value)}
              placeholder="Contoh: VII-A · Pertemuan ke-4"
              className="input input-bordered w-full border-base-300 bg-base-100 text-base-content focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="modal-uji-catatan" className="block text-sm font-medium text-base-content">
              Catatan Singkat
            </label>
            <textarea
              id="modal-uji-catatan"
              rows={3}
              value={modalNoteBody}
              onChange={(event) => setModalNoteBody(event.target.value)}
              placeholder="Ketik catatan panjang di sini untuk menguji gulir isi modal saat keyboard terbuka..."
              className="textarea textarea-bordered w-full border-base-300 bg-base-100 text-base-content focus:border-primary"
            />
          </div>
        </div>
      </Modal>
    </div>
  )
}
