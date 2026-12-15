import { Link } from '@tanstack/react-router'
import {
  Building2,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  ClipboardCheck,
  Layers,
  type LucideIcon,
  ShieldAlert,
  SlidersHorizontal,
  UploadCloud,
  UserCog,
  Users,
} from 'lucide-react'
import { getCardClasses } from '@/components/ui/card-styles'
import { PageHeader } from '@/components/ui/page-header'
import { USER_ROLES } from '@/shared/constants/roles'
import type { AuthUser } from '@/shared/types/auth'

export interface SettingsMenuProps {
  user: AuthUser
}

interface SettingsMenuItem {
  to:
    | '/pengaturan/akun'
    | '/pengaturan/sekolah'
    | '/pengaturan/tahun-ajaran'
    | '/pengaturan/penilaian'
    | '/pengaturan/presensi'
    | '/pengaturan/pengguna'
    | '/pengaturan/kalender-akademik'
    | '/pengaturan/unggah-file'
    | '/pengaturan/kategori-penilaian'
    | '/pengaturan/log-audit'
  title: string
  description: string
  icon: LucideIcon
  adminOnly?: boolean
  adminOrHeadmasterOnly?: boolean
  teacherOnly?: boolean
}

const SETTINGS_MENU_ITEMS: ReadonlyArray<SettingsMenuItem> = [
  {
    to: '/pengaturan/akun',
    title: 'Akun & Tampilan',
    description: 'Lihat informasi profil Anda, ganti kata sandi, dan atur tema terang atau gelap.',
    icon: UserCog,
  },
  {
    to: '/pengaturan/sekolah',
    title: 'Identitas Sekolah',
    description:
      'Atur nama sekolah, jenjang pendidikan, serta pola hari masuk sekolah (Senin–Jumat atau Senin–Sabtu).',
    icon: Building2,
    adminOnly: true,
  },
  {
    to: '/pengaturan/tahun-ajaran',
    title: 'Tahun Ajaran & Semester',
    description: 'Tambah, ubah, hapus, dan tentukan satu tahun ajaran yang sedang aktif.',
    icon: CalendarRange,
    adminOnly: true,
  },
  {
    to: '/pengaturan/penilaian',
    title: 'Pengaturan Penilaian',
    description: 'Tetapkan rentang nilai, batas ketuntasan, dan aturan nilai remedial.',
    icon: SlidersHorizontal,
    adminOnly: true,
  },
  {
    to: '/pengaturan/presensi',
    title: 'Pengaturan Presensi',
    description: 'Tentukan apakah status Sakit dan Izin dihitung hadir dalam rekap kehadiran.',
    icon: ClipboardCheck,
    adminOnly: true,
  },
  {
    to: '/pengaturan/pengguna',
    title: 'Kelola Akun Pengguna',
    description: 'Buat akun Guru, Kepala Sekolah, dan Admin serta generate ulang kata sandi.',
    icon: Users,
    adminOnly: true,
  },
  {
    to: '/pengaturan/kalender-akademik',
    title: 'Kalender Akademik',
    description: 'Atur hari libur nasional, libur sekolah, serta kegiatan non-belajar per tahun ajaran.',
    icon: CalendarDays,
    adminOnly: true,
  },
  {
    to: '/pengaturan/unggah-file',
    title: 'Pengaturan Unggah File',
    description:
      'Atur aktif/nonaktif unggah file, pilihan penyimpanan server, batas ukuran (1–4 MB), dan jenis file yang diizinkan.',
    icon: UploadCloud,
    adminOnly: true,
  },
  {
    to: '/pengaturan/kategori-penilaian',
    title: 'Kategori & Bobot Penilaian',
    description: 'Atur komponen formatif, sumatif, dan bobot persen (total 100%) per kelas dan mata pelajaran yang Anda ampu.',
    icon: Layers,
    teacherOnly: true,
  },
  {
    to: '/pengaturan/log-audit',
    title: 'Log Audit Keamanan',
    description:
      'Telusuri riwayat baca-saja aktivitas sensitif seperti reset kata sandi, perubahan nilai, persetujuan supervisi, dan ekspor data.',
    icon: ShieldAlert,
    adminOrHeadmasterOnly: true,
  },
]

// Menu pengaturan yang hanya menampilkan item sesuai peran pengguna aktif
export function SettingsMenu({ user }: SettingsMenuProps) {
  const isAdmin = user.role === USER_ROLES.ADMIN
  const isHeadmaster = user.role === USER_ROLES.HEADMASTER
  const isTeacher = user.role === USER_ROLES.TEACHER
  const accountItems = SETTINGS_MENU_ITEMS.filter(
    (item) => !item.adminOnly && !item.teacherOnly && !item.adminOrHeadmasterOnly,
  )
  const teacherItems = isTeacher ? SETTINGS_MENU_ITEMS.filter((item) => item.teacherOnly) : []
  const auditItems =
    isAdmin || isHeadmaster
      ? SETTINGS_MENU_ITEMS.filter((item) => item.adminOrHeadmasterOnly)
      : []
  const adminItems = isAdmin ? SETTINGS_MENU_ITEMS.filter((item) => item.adminOnly) : []

  const renderCard = (item: SettingsMenuItem) => {
    const Icon = item.icon

    return (
      <Link
        key={item.to}
        to={item.to}
        search={item.to === '/pengaturan/kategori-penilaian' ? { assignmentId: '' } : undefined}
        className={getCardClasses({
          padding: 'md',
          interactive: true,
          className: 'group flex items-start justify-between gap-4',
        })}
      >
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <h3 className="text-base font-semibold text-base-content transition-colors group-hover:text-primary">
              {item.title}
            </h3>
            <p className="text-sm leading-relaxed text-base-content/70">{item.description}</p>
          </div>
        </div>
        <ChevronRight
          className="mt-1 h-5 w-5 shrink-0 text-base-content/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden="true"
        />
      </Link>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan"
        description={
          isAdmin
            ? 'Kelola akun pribadi serta seluruh pengaturan sekolah, tahun ajaran, penilaian, presensi, dan pengguna.'
            : 'Kelola pengaturan akun pribadi, kata sandi, dan tampilan aplikasi Anda.'
        }
      />

      <section className="space-y-3" aria-labelledby="settings-account-heading">
        <h2
          id="settings-account-heading"
          className="text-xs font-semibold tracking-wider text-base-content/65 uppercase"
        >
          Akun Pribadi
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{accountItems.map(renderCard)}</div>
      </section>

      {teacherItems.length > 0 ? (
        <section className="space-y-3" aria-labelledby="settings-teacher-heading">
          <h2
            id="settings-teacher-heading"
            className="text-xs font-semibold tracking-wider text-base-content/65 uppercase"
          >
            Pengaturan Pembelajaran (Guru &amp; Wali Kelas)
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{teacherItems.map(renderCard)}</div>
        </section>
      ) : null}

      {auditItems.length > 0 ? (
        <section className="space-y-3" aria-labelledby="settings-audit-heading">
          <h2
            id="settings-audit-heading"
            className="text-xs font-semibold tracking-wider text-base-content/65 uppercase"
          >
            Keamanan &amp; Audit (Admin &amp; Kepala Sekolah)
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{auditItems.map(renderCard)}</div>
        </section>
      ) : null}

      {adminItems.length > 0 ? (
        <section className="space-y-3" aria-labelledby="settings-admin-heading">
          <h2
            id="settings-admin-heading"
            className="text-xs font-semibold tracking-wider text-base-content/65 uppercase"
          >
            Pengaturan Sekolah (Khusus Admin)
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{adminItems.map(renderCard)}</div>
        </section>
      ) : null}
    </div>
  )
}
