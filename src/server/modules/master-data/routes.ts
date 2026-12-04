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
  createClass,
  createStudent,
  createStudentAccount,
  createSubject,
  createSubjectAssignment,
  deleteClass,
  deleteStudent,
  deleteSubject,
  deleteSubjectAssignment,
  getMasterDataOptions,
  listClasses,
  listStudents,
  listSubjectAssignments,
  listSubjects,
  regenerateStudentAccountPassword,
  updateClass,
  updateStudent,
  updateSubject,
  updateSubjectAssignment,
} from '@/server/modules/master-data/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  classSchema,
  classSearchSchema,
  studentSchema,
  studentSearchSchema,
  subjectAssignmentSchema,
  subjectAssignmentSearchSchema,
  subjectSchema,
  subjectSearchSchema,
} from '@/shared/schemas/master-data'

const uuidParamSchema = z.object({
  id: z.string().uuid('ID data tidak valid'),
})

export const masterDataRoutes = new Hono<AuthMiddlewareEnv>()

// Seluruh endpoint Data Dasar memerlukan sesi aktif dan kata sandi sudah siap
masterDataRoutes.use('*', requireAuth, requirePasswordReady)

const allowReadMasterData = requireRole(USER_ROLES.ADMIN, USER_ROLES.HEADMASTER)
const allowWriteMasterData = requireRole(USER_ROLES.ADMIN)

// Opsi referensi bersama (tahun ajaran, guru, kelas aktif, mata pelajaran)
masterDataRoutes.get('/opsi', allowReadMasterData, async (c) => {
  const data = await getMasterDataOptions()
  return c.json(data)
})

// ============================================================================
// KELAS (/api/data-dasar/kelas)
// ============================================================================

masterDataRoutes.get('/kelas', allowReadMasterData, async (c) => {
  const parsed = classSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    academicYearId: c.req.query('academicYearId'),
  })

  const data = await listClasses(parsed)
  return c.json(data)
})

masterDataRoutes.post(
  '/kelas',
  allowWriteMasterData,
  zValidator('json', classSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await createClass(body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 201)
  },
)

masterDataRoutes.put(
  '/kelas/:id',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', classSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const result = await updateClass(id, body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

masterDataRoutes.delete(
  '/kelas/:id',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await deleteClass(id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// ============================================================================
// SISWA & AKUN SISWA (/api/data-dasar/siswa)
// ============================================================================

masterDataRoutes.get('/siswa', allowReadMasterData, async (c) => {
  const parsed = studentSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    classId: c.req.query('classId'),
    status: c.req.query('status'),
    accountStatus: c.req.query('accountStatus'),
  })

  const data = await listStudents(parsed)
  return c.json(data)
})

masterDataRoutes.post(
  '/siswa',
  allowWriteMasterData,
  zValidator('json', studentSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await createStudent(body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 201)
  },
)

masterDataRoutes.put(
  '/siswa/:id',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', studentSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const result = await updateStudent(id, body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

masterDataRoutes.delete(
  '/siswa/:id',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await deleteStudent(id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// Membuat akun login siswa memakai NISN dan kata sandi acak dari server (khusus Admin)
masterDataRoutes.post(
  '/siswa/:id/buat-akun',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await createStudentAccount(id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 201)
  },
)

// Meng-generate ulang kata sandi akun siswa langsung dari halaman daftar siswa (khusus Admin)
masterDataRoutes.post(
  '/siswa/:id/generate-ulang-kata-sandi',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await regenerateStudentAccountPassword(id, session.user.id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// ============================================================================
// MATA PELAJARAN (/api/data-dasar/mata-pelajaran)
// ============================================================================

masterDataRoutes.get('/mata-pelajaran', allowReadMasterData, async (c) => {
  const parsed = subjectSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
  })

  const data = await listSubjects(parsed)
  return c.json(data)
})

masterDataRoutes.post(
  '/mata-pelajaran',
  allowWriteMasterData,
  zValidator('json', subjectSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await createSubject(body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 201)
  },
)

masterDataRoutes.put(
  '/mata-pelajaran/:id',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', subjectSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const result = await updateSubject(id, body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

masterDataRoutes.delete(
  '/mata-pelajaran/:id',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await deleteSubject(id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// ============================================================================
// PENUGASAN MENGAJAR (/api/data-dasar/penugasan-mengajar)
// ============================================================================

masterDataRoutes.get('/penugasan-mengajar', allowReadMasterData, async (c) => {
  const parsed = subjectAssignmentSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    classId: c.req.query('classId'),
    teacherId: c.req.query('teacherId'),
    subjectId: c.req.query('subjectId'),
  })

  const data = await listSubjectAssignments(parsed)
  return c.json(data)
})

masterDataRoutes.post(
  '/penugasan-mengajar',
  allowWriteMasterData,
  zValidator('json', subjectAssignmentSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await createSubjectAssignment(body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 201)
  },
)

masterDataRoutes.put(
  '/penugasan-mengajar/:id',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', subjectAssignmentSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const result = await updateSubjectAssignment(id, body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

masterDataRoutes.delete(
  '/penugasan-mengajar/:id',
  allowWriteMasterData,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await deleteSubjectAssignment(id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)
