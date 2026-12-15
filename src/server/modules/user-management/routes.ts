import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { recordAuditLog } from '@/server/modules/audit-log/service'
import {
  createManagedUser,
  listManagedUsers,
  regenerateUserPassword,
} from '@/server/modules/user-management/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { AUDIT_ACTIONS } from '@/shared/constants/audit-log'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  createManagedUserSchema,
  userManagementSearchSchema,
} from '@/shared/schemas/user-management'

const userIdParamSchema = z.object({
  id: z.string().trim().min(1, 'ID pengguna tidak valid'),
})

export const userManagementRoutes = new Hono<AuthMiddlewareEnv>()

// Seluruh endpoint manajemen pengguna hanya boleh diakses oleh Admin
userManagementRoutes.use('*', requireAuth, requirePasswordReady, requireRole(USER_ROLES.ADMIN))

// Membaca daftar akun pengguna dengan pencarian, filter peran, urutan, dan halaman
userManagementRoutes.get('/', async (c) => {
  const parsedSearch = userManagementSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    role: c.req.query('role'),
  })

  const data = await listManagedUsers(parsedSearch)
  return c.json(data)
})

// Membuat akun staf baru (Guru, Kepala Sekolah, Admin) beserta kata sandi hasil generate server
userManagementRoutes.post(
  '/',
  zValidator('json', createManagedUserSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const session = c.get('session')
    const result = await createManagedUser(body)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    // Catat pembuatan akun & peran tanpa pernah menyertakan kata sandi hasil generate
    await recordAuditLog({
      actor: session.user,
      action: AUDIT_ACTIONS.USER_CREATED,
      entityType: 'users',
      entityId: result.data.user.id,
      summary: `Membuat akun ${result.data.user.role} untuk ${result.data.user.name}.`,
      headers: c.req.raw.headers,
    })

    return c.json(result.data, 201)
  },
)

// Meng-generate ulang kata sandi akun pengguna dengan status wajib ganti aktif kembali
userManagementRoutes.post(
  '/:id/generate-ulang-kata-sandi',
  zValidator('param', userIdParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await regenerateUserPassword(id, session.user.id)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    // Catat reset kata sandi tanpa pernah menyertakan kata sandi baru
    await recordAuditLog({
      actor: session.user,
      action: AUDIT_ACTIONS.USER_PASSWORD_RESET,
      entityType: 'users',
      entityId: result.data.user.id,
      summary: `Mereset kata sandi akun ${result.data.user.name} (${result.data.user.role}).`,
      headers: c.req.raw.headers,
    })

    return c.json(result.data)
  },
)
