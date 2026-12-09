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
  createTeachingMaterialFromFile,
  createTeachingMaterialFromLink,
  deleteTeachingMaterial,
  downloadTeachingMaterialFile,
  getMaterialOptions,
  listTeachingMaterials,
  updateTeachingMaterialFromFile,
  updateTeachingMaterialFromLink,
} from '@/server/modules/material/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { MAX_MATERIAL_FILE_SIZE_BYTES, MAX_MATERIAL_FILE_SIZE_LABEL } from '@/shared/constants/material'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  teachingMaterialLinkPayloadSchema,
  teachingMaterialMetadataSchema,
  teachingMaterialSearchSchema,
} from '@/shared/schemas/material'

const uuidParamSchema = z.object({
  id: z.string().uuid('ID materi ajar tidak valid'),
})

// Batas toleransi overhead multipart/form-data di luar ukuran file maksimal 4 MB
const MAX_MULTIPART_BODY_BYTES = MAX_MATERIAL_FILE_SIZE_BYTES + 262_144

function extractMetadataFromFormData(formData: FormData) {
  const getText = (key: string) => {
    const val = formData.get(key)
    return typeof val === 'string' ? val : ''
  }

  return teachingMaterialMetadataSchema.safeParse({
    subjectId: getText('subjectId'),
    title: getText('title'),
    type: getText('type'),
    description: getText('description'),
  })
}

export const materialRoutes = new Hono<AuthMiddlewareEnv>()

// Seluruh endpoint Bank Materi Ajar mewajibkan login dan kata sandi sudah siap
materialRoutes.use('*', requireAuth, requirePasswordReady)

// Keputusan Project Owner: Guru, Kepala Sekolah, dan Siswa boleh melihat/mengunduh; Admin ditolak (403)
const allowReadMaterial = requireRole(
  USER_ROLES.TEACHER,
  USER_ROLES.HEADMASTER,
  USER_ROLES.STUDENT,
)

// Keputusan Project Owner: hanya Guru yang boleh menambah, mengubah, atau menghapus materi miliknya
const allowWriteMaterial = requireRole(USER_ROLES.TEACHER)

materialRoutes.get('/opsi', allowReadMaterial, async (c) => {
  const data = await getMaterialOptions()
  return c.json(data)
})

materialRoutes.get('/', allowReadMaterial, async (c) => {
  const session = c.get('session')
  const parsed = teachingMaterialSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    type: c.req.query('type'),
    subjectId: c.req.query('subjectId'),
    ownerFilter: c.req.query('ownerFilter'),
  })

  const data = await listTeachingMaterials(parsed, session.user)
  return c.json(data)
})

materialRoutes.get(
  '/:id/unduh',
  allowReadMaterial,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await downloadTeachingMaterialFile(id)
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

materialRoutes.post('/', allowWriteMaterial, async (c) => {
  const session = c.get('session')
  const contentType = (c.req.header('content-type') ?? '').toLowerCase()

  if (contentType.startsWith('multipart/form-data')) {
    const contentLengthHeader = c.req.header('content-length')
    if (contentLengthHeader) {
      const contentLength = Number(contentLengthHeader)
      if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BODY_BYTES) {
        return c.json(
          {
            code: 'FILE_TOO_LARGE',
            message: `Ukuran file melebihi batas maksimal ${MAX_MATERIAL_FILE_SIZE_LABEL}.`,
          },
          400,
        )
      }
    }

    let formData: FormData
    try {
      formData = await c.req.formData()
    } catch {
      return c.json(
        {
          code: 'INVALID_MULTIPART',
          message: 'Data unggahan file tidak dapat diproses.',
        },
        400,
      )
    }

    const metadataResult = extractMetadataFromFormData(formData)
    if (!metadataResult.success) {
      return c.json(formatZodValidationResponse(metadataResult.error.issues), 400)
    }

    const uploadedFile = formData.get('file')
    if (!(uploadedFile instanceof File)) {
      return c.json(
        {
          code: 'FILE_REQUIRED',
          message: 'Pilih file materi yang akan diunggah.',
        },
        400,
      )
    }

    const result = await createTeachingMaterialFromFile(
      {
        metadata: metadataResult.data,
        file: uploadedFile,
      },
      session.user,
    )
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 201)
  }

  const rawBody = await c.req.json().catch(() => null)
  const parsed = teachingMaterialLinkPayloadSchema.safeParse(rawBody)
  if (!parsed.success) {
    return c.json(formatZodValidationResponse(parsed.error.issues), 400)
  }

  const result = await createTeachingMaterialFromLink(parsed.data, session.user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data, 201)
})

materialRoutes.put(
  '/:id',
  allowWriteMaterial,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const contentType = (c.req.header('content-type') ?? '').toLowerCase()

    if (contentType.startsWith('multipart/form-data')) {
      const contentLengthHeader = c.req.header('content-length')
      if (contentLengthHeader) {
        const contentLength = Number(contentLengthHeader)
        if (Number.isFinite(contentLength) && contentLength > MAX_MULTIPART_BODY_BYTES) {
          return c.json(
            {
              code: 'FILE_TOO_LARGE',
              message: `Ukuran file melebihi batas maksimal ${MAX_MATERIAL_FILE_SIZE_LABEL}.`,
            },
            400,
          )
        }
      }

      let formData: FormData
      try {
        formData = await c.req.formData()
      } catch {
        return c.json(
          {
            code: 'INVALID_MULTIPART',
            message: 'Data pembaruan file tidak dapat diproses.',
          },
          400,
        )
      }

      const metadataResult = extractMetadataFromFormData(formData)
      if (!metadataResult.success) {
        return c.json(formatZodValidationResponse(metadataResult.error.issues), 400)
      }

      const rawFile = formData.get('file')
      const replacementFile =
        rawFile instanceof File && (rawFile.name.trim().length > 0 || rawFile.size > 0)
          ? rawFile
          : null

      const result = await updateTeachingMaterialFromFile(
        id,
        {
          metadata: metadataResult.data,
          file: replacementFile,
        },
        session.user,
      )
      if (!result.ok) {
        return c.json({ code: result.code, message: result.message }, result.status)
      }
      return c.json(result.data)
    }

    const rawBody = await c.req.json().catch(() => null)
    const parsed = teachingMaterialLinkPayloadSchema.safeParse(rawBody)
    if (!parsed.success) {
      return c.json(formatZodValidationResponse(parsed.error.issues), 400)
    }

    const result = await updateTeachingMaterialFromLink(id, parsed.data, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

materialRoutes.delete(
  '/:id',
  allowWriteMaterial,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await deleteTeachingMaterial(id, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)
