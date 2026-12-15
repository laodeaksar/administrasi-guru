import { Hono } from 'hono'
import { getAuth, isRequestOriginTrusted } from '@/server/auth'
import { getDatabaseHealth } from '@/server/db/bootstrap'
import { isDatabaseConfigured } from '@/server/db/client'
import {
  assessmentCategoryRoutes,
  assessmentRoutes,
  homeroomRoutes,
} from '@/server/modules/assessment/routes'
import { assignmentRoutes } from '@/server/modules/assignment/routes'
import { studentAssignmentRoutes } from '@/server/modules/assignment/student-routes'
import { attendanceRoutes } from '@/server/modules/attendance/routes'
import { attitudeRoutes } from '@/server/modules/attitude/routes'
import { authRoutes } from '@/server/modules/auth/routes'
import { adminCalendarRoutes, calendarRoutes } from '@/server/modules/calendar/routes'
import { dashboardRoutes } from '@/server/modules/dashboard/routes'
import { exportRoutes } from '@/server/modules/export/routes'
import { itemAnalysisRoutes } from '@/server/modules/item-analysis/routes'
import { journalRoutes } from '@/server/modules/journal/routes'
import { masterDataRoutes } from '@/server/modules/master-data/routes'
import { materialRoutes } from '@/server/modules/material/routes'
import { questionBankRoutes } from '@/server/modules/question-bank/routes'
import { scheduleRoutes } from '@/server/modules/schedule/routes'
import { settingsRoutes } from '@/server/modules/settings/routes'
import { supervisionRoutes } from '@/server/modules/supervision/routes'
import { teachingDocumentRoutes } from '@/server/modules/teaching-document/routes'
import { userManagementRoutes } from '@/server/modules/user-management/routes'

// Aplikasi Hono utama yang berjalan di dalam TanStack Start (satu proyek, satu deployment)
export const apiApp = new Hono().basePath('/api')

// Validasi Origin global pada seluruh rute mutasi berbasis cookie (POST/PUT/PATCH/DELETE)
// untuk mencegah permintaan lintas-situs tidak sah saat cookie menggunakan SameSite=None di HTTPS
apiApp.use('*', async (c, next) => {
  const method = c.req.method.toUpperCase()
  const isMutating = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS'
  if (isMutating && !c.req.path.startsWith('/api/auth/')) {
    if (!isRequestOriginTrusted(c.req.raw.headers)) {
      console.warn('[API] Permintaan mutasi ditolak karena header Origin tidak dipercaya.')
      return c.json(
        {
          code: 'ORIGIN_NOT_ALLOWED',
          message: 'Permintaan ditolak karena asal domain tidak dikenali.',
        },
        403,
      )
    }
  }
  await next()
})

// Endpoint pemeriksaan kesiapan database & migrasi awal (tanpa data sensitif)
apiApp.get('/kesehatan', async (c) => {
  const health = await getDatabaseHealth()
  return c.json(health, health.ok ? 200 : 503)
})

// Menolak pendaftaran mandiri pada jalur Better Auth sebagai lapisan pengaman tambahan
apiApp.all('/auth/sign-up/*', (c) => {
  return c.json(
    {
      code: 'FORBIDDEN',
      message: 'Pendaftaran mandiri tidak tersedia. Akun dibuat oleh Admin sekolah.',
    },
    403,
  )
})

// Jalur bawaan Better Auth (/api/auth/*)
apiApp.all('/auth/*', async (c) => {
  if (!isDatabaseConfigured()) {
    return c.json(
      {
        code: 'DATABASE_NOT_CONFIGURED',
        message: 'Koneksi database belum diatur.',
      },
      503,
    )
  }
  return getAuth().handler(c.req.raw)
})

// Modul autentikasi aplikasi (email/NISN, ganti kata sandi, keluar, verifikasi peran)
apiApp.route('/autentikasi', authRoutes)

// Modul pengaturan Admin, kategori penilaian Guru, & manajemen akun pengguna (jalur spesifik lebih dulu)
apiApp.route('/pengaturan/pengguna', userManagementRoutes)
apiApp.route('/pengaturan/kalender-akademik', adminCalendarRoutes)
apiApp.route('/pengaturan/kategori-penilaian', assessmentCategoryRoutes)
apiApp.route('/pengaturan', settingsRoutes)

// Modul Data Dasar (kelas, siswa, mata pelajaran, penugasan mengajar) & Jadwal Mengajar
apiApp.route('/data-dasar', masterDataRoutes)
apiApp.route('/jadwal-mengajar', scheduleRoutes)

// Modul Jurnal Mengajar, Rekap Presensi, Penilaian, & Kelas Perwalian
apiApp.route('/jurnal-mengajar', journalRoutes)
apiApp.route('/presensi', attendanceRoutes)
apiApp.route('/nilai', assessmentRoutes)
apiApp.route('/kelas-perwalian', homeroomRoutes)
apiApp.route('/catatan-sikap', attitudeRoutes)
apiApp.route('/kalender-akademik', calendarRoutes)
apiApp.route('/bank-materi', materialRoutes)
apiApp.route('/perangkat-ajar', teachingDocumentRoutes)
apiApp.route('/bank-soal', questionBankRoutes)
apiApp.route('/analisis-soal', itemAnalysisRoutes)
apiApp.route('/supervisi', supervisionRoutes)
apiApp.route('/tugas', assignmentRoutes)
apiApp.route('/tugas-saya', studentAssignmentRoutes)

// Modul Dasbor & Ekspor Laporan (PDF dan Excel)
apiApp.route('/dasbor', dashboardRoutes)
apiApp.route('/ekspor', exportRoutes)

// Penanganan endpoint API yang tidak ditemukan
apiApp.notFound((c) => {
  return c.json(
    {
      code: 'NOT_FOUND',
      message: 'Endpoint API tidak ditemukan.',
    },
    404,
  )
})

// Penanganan error tak terduga di API agar tidak membocorkan detail internal
apiApp.onError((error, c) => {
  console.error('[API Error]', error instanceof Error ? error.message : 'Unknown error')
  return c.json(
    {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Terjadi kendala pada server. Silakan coba lagi beberapa saat.',
    },
    500,
  )
})
