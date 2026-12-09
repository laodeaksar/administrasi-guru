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
  createTeachingDocument,
  deleteTeachingDocument,
  downloadTeachingDocumentAttachment,
  getTeachingDocumentDetail,
  getTeachingDocumentOptions,
  listTeachingDocuments,
  recallTeachingDocumentToDraft,
  reviewTeachingDocument,
  submitTeachingDocumentForReview,
  updateTeachingDocument,
} from '@/server/modules/teaching-document/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { MAX_MATERIAL_FILE_SIZE_BYTES, MAX_MATERIAL_FILE_SIZE_LABEL } from '@/shared/constants/material'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  reviewTeachingDocumentSchema,
  type TeachingDocumentPayload,
  teachingDocumentPayloadSchema,
  teachingDocumentSearchSchema,
} from '@/shared/schemas/teaching-document'

const uuidParamSchema = z.object({
  id: z.string().uuid('ID perangkat ajar tidak valid'),
})

// Batas aman overhead multipart/form-data di luar ukuran file lampiran maksimal 4 MB
const MAX_MULTIPART_BODY_BYTES = MAX_MATERIAL_FILE_SIZE_BYTES + 512_000

async function parseTeachingDocumentRequest(c: {
  req: {
    header: (name: string) => string | undefined
    formData: () => Promise<FormData>
    json: () => Promise<unknown>
  }
}): Promise<
  | { ok: true; payload: TeachingDocumentPayload; file: File | null }
  | { ok: false; status: 400; body: Record<string, unknown> }
> {
  const contentType = (c.req.header('content-type') ?? '').toLowerCase()

  if (contentType.startsWith('multipart/form-data')) {
    const contentLengthHeader = c.req.header('content-length')
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader)
      if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BODY_BYTES) {
        return {
          ok: false,
          status: 400,
          body: {
            code: 'FILE_TOO_LARGE',
            message: `Ukuran file lampiran melebihi batas maksimal ${MAX_MATERIAL_FILE_SIZE_LABEL}.`,
          },
        }
      }
    }

    let formData: FormData
    try {
      formData = await c.req.formData()
    } catch {
      return {
        ok: false,
        status: 400,
        body: {
          code: 'INVALID_MULTIPART',
          message: 'Data formulir perangkat ajar tidak dapat diproses.',
        },
      }
    }

    const rawPayloadField = formData.get('payload')
    if (typeof rawPayloadField !== 'string') {
      return {
        ok: false,
        status: 400,
        body: {
          code: 'VALIDATION_ERROR',
          message: 'Isian perangkat ajar tidak ditemukan.',
        },
      }
    }

    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(rawPayloadField)
    } catch {
      return {
        ok: false,
        status: 400,
        body: {
          code: 'INVALID_JSON',
          message: 'Format isian perangkat ajar tidak valid.',
        },
      }
    }

    const validated = teachingDocumentPayloadSchema.safeParse(parsedJson)
    if (!validated.success) {
      return {
        ok: false,
        status: 400,
        body: formatZodValidationResponse(validated.error.issues),
      }
    }

    const rawFile = formData.get('file')
    const uploadedFile =
      rawFile instanceof File && (rawFile.name.trim().length > 0 || rawFile.size > 0)
        ? rawFile
        : null

    return {
      ok: true,
      payload: validated.data,
      file: uploadedFile,
    }
  }

  const rawBody = await c.req.json().catch(() => null)
  const validated = teachingDocumentPayloadSchema.safeParse(rawBody)
  if (!validated.success) {
    return {
      ok: false,
      status: 400,
      body: formatZodValidationResponse(validated.error.issues),
    }
  }

  return {
    ok: true,
    payload: validated.data,
    file: null,
  }
}

export const teachingDocumentRoutes = new Hono<AuthMiddlewareEnv>()

// Seluruh endpoint Perangkat Ajar mewajibkan login dan kata sandi sudah siap
teachingDocumentRoutes.use('*', requireAuth, requirePasswordReady)

// Keputusan Project Owner: hanya Guru (pengelola miliknya) & Kepala Sekolah (reviewer tunggal); Admin & Siswa ditolak (403)
const allowReadDocument = requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER)
const allowTeacherWrite = requireRole(USER_ROLES.TEACHER)
const allowHeadmasterReview = requireRole(USER_ROLES.HEADMASTER)

teachingDocumentRoutes.get('/opsi', allowReadDocument, async (c) => {
  const session = c.get('session')
  const data = await getTeachingDocumentOptions(session.user)
  return c.json(data)
})

teachingDocumentRoutes.get('/', allowReadDocument, async (c) => {
  const session = c.get('session')
  const parsed = teachingDocumentSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    type: c.req.query('type'),
    status: c.req.query('status'),
    subjectAssignmentId: c.req.query('subjectAssignmentId'),
    teacherId: c.req.query('teacherId'),
  })

  const data = await listTeachingDocuments(parsed, session.user)
  return c.json(data)
})

teachingDocumentRoutes.get(
  '/:id',
  allowReadDocument,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await getTeachingDocumentDetail(id, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

teachingDocumentRoutes.get(
  '/:id/unduh',
  allowReadDocument,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await downloadTeachingDocumentAttachment(id, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    const safeAttachmentName = result.data.fileName.replace(/["\\\r\n]/g, '_')
    const headers = new Headers({
      'Content-Type': result.data.mimeType,
      'Content-Disposition': `attachment; filename="${safeAttachmentName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    })

    return new Response(Buffer.from(result.data.bytes), {
      status: 200,
      headers,
    })
  },
)

teachingDocumentRoutes.post('/', allowTeacherWrite, async (c) => {
  const session = c.get('session')
  const parsed = await parseTeachingDocumentRequest(c)
  if (!parsed.ok) {
    return c.json(parsed.body, parsed.status)
  }

  const result = await createTeachingDocument(
    {
      payload: parsed.payload,
      file: parsed.file,
    },
    session.user,
  )
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data, 201)
})

teachingDocumentRoutes.put(
  '/:id',
  allowTeacherWrite,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const parsed = await parseTeachingDocumentRequest(c)
    if (!parsed.ok) {
      return c.json(parsed.body, parsed.status)
    }

    const result = await updateTeachingDocument(
      id,
      {
        payload: parsed.payload,
        file: parsed.file,
      },
      session.user,
    )
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

teachingDocumentRoutes.delete(
  '/:id',
  allowTeacherWrite,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await deleteTeachingDocument(id, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

teachingDocumentRoutes.post(
  '/:id/ajukan',
  allowTeacherWrite,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await submitTeachingDocumentForReview(id, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

teachingDocumentRoutes.post(
  '/:id/tarik-draft',
  allowTeacherWrite,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await recallTeachingDocumentToDraft(id, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

teachingDocumentRoutes.post(
  '/:id/review',
  allowHeadmasterReview,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', reviewTeachingDocumentSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const session = c.get('session')
    const result = await reviewTeachingDocument(id, body, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)
