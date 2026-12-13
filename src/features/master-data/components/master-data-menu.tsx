import { Link } from '@tanstack/react-router'
import {
  BookMarked,
  CalendarClock,
  ChevronRight,
  GraduationCap,
  School,
  Users,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { getCardClasses } from '@/components/ui/card-styles'
import { PageHeader } from '@/components/ui/page-header'
import { useMasterDataOptionsQuery } from '@/features/master-data/queries/master-data-queries'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'

export interface MasterDataMenuProps {
  role: UserRole
}

interface MasterDataCardItem {
  to:
    | '/data-dasar/kelas'
    | '/data-dasar/siswa'
    | '/data-dasar/mata-pelajaran'
    | '/data-dasar/penugasan-mengajar'
    | '/jadwal-mengajar'
  title: string
  description: string
  icon: typeof School
  step: string
}

const MENU_ITEMS: ReadonlyArray<MasterDataCardItem> = [
  {
    to: '/data-dasar/kelas',
    title: 'Kelas & Wali Kelas',
    description: 'Kelola daftar rombongan belajar, tingkat, tahun ajaran, dan penetapan wali kelas.',
    icon: School,
    step: 'Langkah 1',
  },
  {
    to: '/data-dasar/siswa',
    title: 'Siswa & Akun Siswa',
    description:
      'Kelola data siswa (NISN, nama, jenis kelamin), penempatan kelas aktif, serta pembuatan akun login NISN.',
    icon: GraduationCap,
    step: 'Langkah 2',
  },
  {
    to: '/data-dasar/mata-pelajaran',
    title: 'Mata Pelajaran',
    description: 'Kelola kode dan nama mata pelajaran yang diajarkan di sekolah.',
    icon: BookMarked,
    step: 'Langkah 3',
  },
  {
    to: '/data-dasar/penugasan-mengajar',
    title: 'Penugasan Mengajar',
    description: 'Tentukan guru pengampu untuk setiap mata pelajaran di tiap kelas pada tahun ajaran aktif.',
    icon: Users,
    step: 'Langkah 4',
  },
  {
    to: '/jadwal-mengajar',
    title: 'Jadwal Mengajar',
    description: 'Susun hari dan jam mengajar mingguan berdasarkan penugasan guru pada tahun ajaran aktif.',
    icon: CalendarClock,
    step: 'Langkah 5',
  },
]

// Halaman menu utama Data Dasar (/data-dasar) untuk Admin (kelola) dan Kepala Sekolah (hanya baca)
export function MasterDataMenu({ role }: MasterDataMenuProps) {
  const { data: options } = useMasterDataOptionsQuery()
  const isAdmin = role === USER_ROLES.ADMIN

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data Dasar Sekolah"
        description={
          isAdmin
            ? 'Siapkan kelas, siswa, mata pelajaran, penugasan guru, dan jadwal mengajar secara berurutan.'
            : 'Lihat ringkasan data kelas, siswa, mata pelajaran, penugasan guru, dan jadwal mengajar.'
        }
        actions={
          options?.activeAcademicYear ? (
            <Badge variant="success" size="sm">
              Aktif: {options.activeAcademicYear.label}
            </Badge>
          ) : (
            <Badge variant="warning" size="sm">
              Belum ada tahun ajaran aktif
            </Badge>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.to}
              to={item.to}
              className={getCardClasses({
                padding: 'md',
                interactive: true,
                className: 'group flex items-start justify-between gap-4',
              })}
            >
              <div className="flex min-w-0 items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-base-content group-hover:text-primary">
                      {item.title}
                    </h2>
                    <Badge variant="neutral" size="xs">
                      {item.step}
                    </Badge>
                  </div>
                  <p className="text-sm leading-relaxed text-base-content/70">{item.description}</p>
                </div>
              </div>
              <ChevronRight
                className="mt-1 h-5 w-5 shrink-0 text-base-content/40 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                aria-hidden="true"
              />
            </Link>
          )
        })}
      </div>
    </div>
  )
}
