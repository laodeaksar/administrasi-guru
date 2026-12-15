import { Hono } from 'hono'
import {
  assertAuthSecretConfiguredInProduction,
  getAuth,
  isRequestOriginTrusted,
  MissingAuthSecretError,
} from '@/server/auth'
import {
  DatabaseNotReadyError,
  getDatabaseHealth,
  getPublicDatabaseHealth,
  isDatabaseSchemaMissingError,
} from '@/server/db/bootstrap'
import { isDatabaseConfigured } from '@/server/db/client'
import {
  requireAuthFresh,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { buildSecurityHeaders } from '@/server/security/headers'
import { USER_ROLES } from '@/shared/constants/roles'
import { auditLogRoutes } from '@/server/modules/audit-log/routes'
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

// Validasi kesiapan kunci sesi produksi, header keamanan HTTP, & Origin global pada rute mutasi
apiApp.use('*', async (c, next) => {
  if (c.req.path !== '/api/kesehatan') {
    assertAuthSecretConfiguredInProduction()
  }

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

  // Pasang header keamanan HTTP pada seluruh respons API (mempertahankan nosniff & Content-Disposition unduhan)
  const securityHeaders = buildSecurityHeaders()
  for (const [headerName, headerValue] of Object.entries(securityHeaders)) {
    if (!c.res.headers.has(headerName)) {
      c.res.headers.set(headerName, headerValue)
    }
  }
})

// Endpoint kesehatan publik minimal: hanya { ok: true/false } tanpa detail konfigurasi atau pesan error mentah
apiApp.get('/kesehatan', async (c) => {
  c.header('Cache-Control', 'no-store')
  const health = await getPublicDatabaseHealth()
  return c.json(health, health.ok ? 200 : 503)
})

// Endpoint diagnostik detail khusus Admin yang sudah login dan telah mengganti kata sandi wajib
apiApp.get(
  '/kesehatan/diagnostik',
  requireAuthFresh,
  requirePasswordReady,
  requireRole(USER_ROLES.ADMIN),
  async (c) => {
    c.header('Cache-Control', 'no-store')
    const health = await getDatabaseHealth()
    return c.json(health, health.ok ? 200 : 503)
  },
)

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

// Modul Dasbor, Ekspor Laporan (PDF/Excel), & Log Audit (baca-saja Admin/Kepala Sekolah)
apiApp.route('/dasbor', dashboardRoutes)
apiApp.route('/ekspor', exportRoutes)
apiApp.route('/audit-log', auditLogRoutes)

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
  if (error instanceof MissingAuthSecretError) {
    console.error(error.message)
    return c.json(
      {
        code: 'AUTH_SECRET_NOT_CONFIGURED',
        message: 'Konfigurasi keamanan sesi server belum lengkap. Hubungi administrator.',
      },
      500,
    )
  }

  if (error instanceof DatabaseNotReadyError || isDatabaseSchemaMissingError(error)) {
    console.error(
      '[DB] Database belum termigrasi atau belum siap. Jalankan workflow db-migrate.yml / npm run db:migrate.',
    )
    return c.json(
      {
        code: 'DATABASE_NOT_MIGRATED',
        message:
          'Database belum siap atau belum dimigrasi. Hubungi administrator untuk menjalankan migrasi database.',
      },
      503,
    )
  }

  console.error('[API Error]', error instanceof Error ? error.message : 'Unknown error')
  return c.json(
    {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Terjadi kendala pada server. Silakan coba lagi beberapa saat.',
    },
    500,
  )
})
