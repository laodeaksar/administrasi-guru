import { Hono } from 'hono'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  questionBankSearchSchema,
  questionBlueprintPayloadSchema,
  questionItemPayloadSchema,
} from '@/shared/schemas/question-bank'
import {
  createQuestionBlueprint,
  createQuestionItem,
  deleteQuestionBlueprint,
  deleteQuestionItem,
  getQuestionBankOptions,
  getQuestionBlueprintDetail,
  getQuestionItemDetail,
  listQuestionBlueprints,
  listQuestionItems,
  updateQuestionBlueprint,
  updateQuestionItem,
} from './service'

// Modul API Bank Soal & Kisi-Kisi (/api/bank-soal/*)
// Hak akses wajib di server:
// - Guru: kelola penuh butir soal & kisi-kisi miliknya sendiri
// - Kepala Sekolah: baca-saja untuk pemantauan
// - Siswa & Admin: ditolak 403 (soal tidak pernah boleh terlihat oleh Siswa)
export const questionBankRoutes = new Hono<AuthMiddlewareEnv>()

questionBankRoutes.use('*', requireAuth, requirePasswordReady)

// GET /api/bank-soal/opsi — Penugasan, daftar mapel, daftar TP dari CP/ATP, & opsi filter
questionBankRoutes.get(
  '/opsi',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER),
  async (c) => {
    const { user } = c.get('session')
    const result = await getQuestionBankOptions(user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// ============================================================================
// KISI-KISI (/api/bank-soal/kisi-kisi/*) — Didaftarkan sebelum /:id
// ============================================================================
questionBankRoutes.get(
  '/kisi-kisi',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER),
  async (c) => {
    const searchState = questionBankSearchSchema.parse(c.req.query())
    const { user } = c.get('session')
    const result = await listQuestionBlueprints(searchState, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

questionBankRoutes.get(
  '/kisi-kisi/:id',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER),
  async (c) => {
    const { user } = c.get('session')
    const result = await getQuestionBlueprintDetail(c.req.param('id'), user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

questionBankRoutes.post('/kisi-kisi', requireRole(USER_ROLES.TEACHER), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = questionBlueprintPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(
      {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Data kisi-kisi tidak valid.',
      },
      400,
    )
  }

  const { user } = c.get('session')
  const result = await createQuestionBlueprint(parsed.data, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data, 201)
})

questionBankRoutes.put('/kisi-kisi/:id', requireRole(USER_ROLES.TEACHER), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = questionBlueprintPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(
      {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Data kisi-kisi tidak valid.',
      },
      400,
    )
  }

  const { user } = c.get('session')
  const result = await updateQuestionBlueprint(c.req.param('id'), parsed.data, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

questionBankRoutes.delete('/kisi-kisi/:id', requireRole(USER_ROLES.TEACHER), async (c) => {
  const { user } = c.get('session')
  const result = await deleteQuestionBlueprint(c.req.param('id'), user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

// ============================================================================
// BUTIR SOAL (/api/bank-soal/*)
// ============================================================================
questionBankRoutes.get(
  '/',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER),
  async (c) => {
    const searchState = questionBankSearchSchema.parse(c.req.query())
    const { user } = c.get('session')
    const result = await listQuestionItems(searchState, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

questionBankRoutes.get(
  '/:id',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER),
  async (c) => {
    const { user } = c.get('session')
    const result = await getQuestionItemDetail(c.req.param('id'), user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

questionBankRoutes.post('/', requireRole(USER_ROLES.TEACHER), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = questionItemPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(
      {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Data butir soal tidak valid.',
      },
      400,
    )
  }

  const { user } = c.get('session')
  const result = await createQuestionItem(parsed.data, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data, 201)
})

questionBankRoutes.put('/:id', requireRole(USER_ROLES.TEACHER), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = questionItemPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(
      {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Data butir soal tidak valid.',
      },
      400,
    )
  }

  const { user } = c.get('session')
  const result = await updateQuestionItem(c.req.param('id'), parsed.data, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

questionBankRoutes.delete('/:id', requireRole(USER_ROLES.TEACHER), async (c) => {
  const { user } = c.get('session')
  const result = await deleteQuestionItem(c.req.param('id'), user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})
