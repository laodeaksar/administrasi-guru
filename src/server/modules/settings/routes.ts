import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import {
  activateAcademicYear,
  createAcademicYear,
  deleteAcademicYear,
  getSchoolSettings,
  listAcademicYears,
  updateAcademicYear,
  updateAttendanceSettings,
  updateGradingSettings,
  updateSchoolIdentity,
  updateUploadSettings,
} from '@/server/modules/settings/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  academicYearSchema,
  academicYearSearchSchema,
  attendanceSettingsSchema,
  gradingSettingsSchema,
  schoolIdentitySchema,
  uploadSettingsSchema,
} from '@/shared/schemas/settings'

const uuidParamSchema = z.object({
  id: z.string().uuid('ID tahun ajaran tidak valid'),
})

export const settingsRoutes = new Hono<AuthMiddlewareEnv>()

// Seluruh endpoint pengaturan sekolah dan tahun ajaran hanya boleh diakses oleh Admin
settingsRoutes.use('*', requireAuth, requirePasswordReady, requireRole(USER_ROLES.ADMIN))

// Membaca seluruh pengaturan sekolah (identitas, penilaian, presensi)
settingsRoutes.get('/sekolah', async (c) => {
  const settings = await getSchoolSettings()
  return c.json({ settings })
})

// Memperbarui nama sekolah dan jenjang pendidikan (/pengaturan/sekolah)
settingsRoutes.put(
  '/sekolah',
  zValidator('json', schoolIdentitySchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const settings = await updateSchoolIdentity(body)
    return c.json({
      settings,
      message: 'Identitas sekolah berhasil disimpan.',
    })
  },
)

// Memperbarui pengaturan penilaian (/pengaturan/penilaian)
settingsRoutes.put(
  '/penilaian',
  zValidator('json', gradingSettingsSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const settings = await updateGradingSettings(body)
    return c.json({
      settings,
      message: 'Pengaturan penilaian berhasil disimpan.',
    })
  },
)

// Memperbarui aturan presensi Sakit/Izin (/pengaturan/presensi)
settingsRoutes.put(
  '/presensi',
  zValidator('json', attendanceSettingsSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const settings = await updateAttendanceSettings(body)
    return c.json({
      settings,
      message: 'Pengaturan presensi berhasil disimpan.',
    })
  },
)

// Memperbarui pengaturan unggah file seragam untuk Bank Materi & Perangkat Ajar (/pengaturan/unggah-file)
settingsRoutes.put(
  '/unggah-file',
  zValidator('json', uploadSettingsSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await updateUploadSettings(body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json({
      settings: result.data,
      message: 'Pengaturan unggah file berhasil disimpan.',
    })
  },
)

// Memperbarui pengaturan unggah file seragam untuk Bank Materi & Perangkat Ajar (/pengaturan/unggah-file)
settingsRoutes.put(
  '/unggah-file',
  zValidator('json', uploadSettingsSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await updateUploadSettings(body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json({
      settings: result.data,
      message: 'Pengaturan unggah file berhasil disimpan.',
    })
  },
)

// Membaca daftar tahun ajaran (pencarian, urutan, halaman)
settingsRoutes.get('/tahun-ajaran', async (c) => {
  const parsedSearch = academicYearSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
  })

  const data = await listAcademicYears(parsedSearch)
  return c.json(data)
})

// Menambah tahun ajaran baru
settingsRoutes.post(
  '/tahun-ajaran',
  zValidator('json', academicYearSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await createAcademicYear(body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json(
      {
        item: result.data,
        message: 'Tahun ajaran berhasil ditambahkan.',
      },
      201,
    )
  },
)

// Mengubah data tahun ajaran
settingsRoutes.put(
  '/tahun-ajaran/:id',
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', academicYearSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const result = await updateAcademicYear(id, body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json({
      item: result.data,
      message: 'Tahun ajaran berhasil diperbarui.',
    })
  },
)

// Menandai satu tahun ajaran sebagai aktif (otomatis menonaktifkan tahun ajaran lain)
settingsRoutes.patch(
  '/tahun-ajaran/:id/aktifkan',
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await activateAcademicYear(id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json({
      item: result.data,
      message: `Tahun ajaran ${result.data.name} (${result.data.semester}) berhasil diaktifkan.`,
    })
  },
)

// Menghapus tahun ajaran
settingsRoutes.delete(
  '/tahun-ajaran/:id',
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await deleteAcademicYear(id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json({
      id: result.data.id,
      message: 'Tahun ajaran berhasil dihapus.',
    })
  },
)
