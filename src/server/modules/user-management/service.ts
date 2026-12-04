import { randomInt, randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import { academicYears, accounts, classes, sessions, users } from '@/server/db/schema'
import { passwordSchema } from '@/shared/schemas/password'
import type {
  CreateManagedUserFormValues,
  UserManagementSearchParams,
} from '@/shared/schemas/user-management'
import type {
  GeneratedUserPasswordResult,
  ManagedUserDto,
  ManagedUserListResponse,
} from '@/shared/types/user-management'

const UPPERCASE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const LOWERCASE_CHARS = 'abcdefghijkmnopqrstuvwxyz'
const DIGIT_CHARS = '23456789'
const SYMBOL_CHARS = '!@#$%^&*-_=+?'
const ALL_PASSWORD_CHARS = `${UPPERCASE_CHARS}${LOWERCASE_CHARS}${DIGIT_CHARS}${SYMBOL_CHARS}`

// Membuat kata sandi acak di sisi server yang dijamin memenuhi seluruh 5 syarat passwordSchema
export function generateCompliantPassword(length = 12): string {
  const pickChar = (pool: string) => pool[randomInt(0, pool.length)] ?? pool[0]

  const chars: string[] = [
    pickChar(UPPERCASE_CHARS),
    pickChar(UPPERCASE_CHARS),
    pickChar(LOWERCASE_CHARS),
    pickChar(LOWERCASE_CHARS),
    pickChar(DIGIT_CHARS),
    pickChar(DIGIT_CHARS),
    pickChar(SYMBOL_CHARS),
    pickChar(SYMBOL_CHARS),
  ]

  while (chars.length < length) {
    chars.push(pickChar(ALL_PASSWORD_CHARS))
  }

  // Acak urutan karakter memakai Fisher-Yates dengan crypto.randomInt
  for (let idx = chars.length - 1; idx > 0; idx -= 1) {
    const swapIdx = randomInt(0, idx + 1)
    const current = chars[idx]
    chars[idx] = chars[swapIdx]
    chars[swapIdx] = current
  }

  const candidate = chars.join('')
  if (!passwordSchema.safeParse(candidate).success) {
    return generateCompliantPassword(length)
  }

  return candidate
}

async function getHomeroomTeacherIds(teacherIds: string[]): Promise<Set<string>> {
  if (teacherIds.length === 0) {
    return new Set()
  }

  const db = getDb()
  const activeYear = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1)

  const whereClause = activeYear[0]
    ? and(
        inArray(classes.homeroomTeacherId, teacherIds),
        eq(classes.academicYearId, activeYear[0].id),
      )
    : inArray(classes.homeroomTeacherId, teacherIds)

  const rows = await db
    .select({ teacherId: classes.homeroomTeacherId })
    .from(classes)
    .where(whereClause)

  const result = new Set<string>()
  for (const row of rows) {
    if (row.teacherId) {
      result.add(row.teacherId)
    }
  }
  return result
}

function mapUserRow(
  row: {
    id: string
    name: string
    email: string
    nip: string | null
    nisn: string | null
    role: ManagedUserDto['role']
    mustChangePassword: boolean
    createdAt: Date
  },
  homeroomIds: Set<string>,
): ManagedUserDto {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    nip: row.nip ?? null,
    nisn: row.nisn ?? null,
    role: row.role,
    mustChangePassword: row.mustChangePassword,
    isHomeroomTeacher: row.role === 'guru' && homeroomIds.has(row.id),
    createdAt: row.createdAt.toISOString(),
  }
}

// Mengambil daftar akun pengguna (pencarian, filter peran, urutan, pembagian halaman)
export async function listManagedUsers(
  params: UserManagementSearchParams,
): Promise<ManagedUserListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const conditions = []
  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    conditions.push(
      or(
        ilike(users.name, pattern),
        ilike(users.email, pattern),
        ilike(users.nip, pattern),
        ilike(users.nisn, pattern),
      ),
    )
  }

  if (params.role && params.role !== 'all') {
    conditions.push(eq(users.role, params.role))
  }

  const whereCondition = conditions.length > 0 ? and(...conditions) : undefined

  const sortOrder = params.sortDir === 'desc' ? desc : asc
  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'email':
        return [sortOrder(users.email), asc(users.name)]
      case 'role':
        return [sortOrder(users.role), asc(users.name)]
      case 'mustChangePassword':
        return [sortOrder(users.mustChangePassword), asc(users.name)]
      case 'createdAt':
        return [sortOrder(users.createdAt), asc(users.name)]
      case 'name':
      default:
        return [sortOrder(users.name), asc(users.email)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .where(whereCondition),
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        nip: users.nip,
        nisn: users.nisn,
        role: users.role,
        mustChangePassword: users.mustChangePassword,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(whereCondition)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  const teacherIds = rows.filter((row) => row.role === 'guru').map((row) => row.id)
  const homeroomIds = await getHomeroomTeacherIds(teacherIds)

  return {
    items: rows.map((row) => mapUserRow(row, homeroomIds)),
    total: countRows[0]?.total ?? 0,
  }
}

export type UserManagementMutationResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 404 | 409; code: string; message: string }

// Membuat akun staf baru (Guru, Kepala Sekolah, atau Admin) beserta kata sandi acak yang dibuat di server
export async function createManagedUser(
  input: CreateManagedUserFormValues,
): Promise<UserManagementMutationResult<GeneratedUserPasswordResult>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1)

  if (existing[0]) {
    return {
      ok: false,
      status: 409,
      code: 'EMAIL_ALREADY_EXISTS',
      message: 'Alamat email tersebut sudah terdaftar pada akun lain.',
    }
  }

  const generatedPassword = generateCompliantPassword(12)
  const hashedPassword = await hashPassword(generatedPassword)
  const userId = randomUUID()
  const accountId = randomUUID()
  const now = new Date()
  const cleanNip = input.nip.trim() || null

  const createdRow = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(users)
      .values({
        id: userId,
        name: input.name,
        email: input.email,
        emailVerified: true,
        nip: cleanNip,
        role: input.role,
        mustChangePassword: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        nip: users.nip,
        nisn: users.nisn,
        role: users.role,
        mustChangePassword: users.mustChangePassword,
        createdAt: users.createdAt,
      })

    await tx.insert(accounts).values({
      id: accountId,
      accountId: userId,
      providerId: 'credential',
      userId,
      password: hashedPassword,
      createdAt: now,
      updatedAt: now,
    })

    return inserted[0]
  })

  return {
    ok: true,
    data: {
      user: mapUserRow(createdRow, new Set()),
      generatedPassword,
      message: 'Akun berhasil dibuat. Salin kata sandi awal karena hanya ditampilkan satu kali.',
    },
  }
}

// Membuat ulang kata sandi acak untuk akun pengguna (reset oleh Admin), mengaktifkan wajib ganti sandi, dan mencabut sesi lama
export async function regenerateUserPassword(
  targetUserId: string,
  actorUserId: string,
): Promise<UserManagementMutationResult<GeneratedUserPasswordResult>> {
  await ensureDatabaseBootstrapped()

  if (targetUserId === actorUserId) {
    return {
      ok: false,
      status: 400,
      code: 'CANNOT_RESET_SELF',
      message:
        'Anda tidak dapat melakukan generate ulang pada akun Anda sendiri. Gunakan halaman Ganti Kata Sandi.',
    }
  }

  const db = getDb()
  const existingRows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      nip: users.nip,
      nisn: users.nisn,
      role: users.role,
      mustChangePassword: users.mustChangePassword,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, targetUserId))
    .limit(1)

  const targetUser = existingRows[0]
  if (!targetUser) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Akun pengguna tidak ditemukan.',
    }
  }

  const generatedPassword = generateCompliantPassword(12)
  const hashedPassword = await hashPassword(generatedPassword)
  const now = new Date()

  const updatedRow = await db.transaction(async (tx) => {
    const existingAccount = await tx
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.userId, targetUserId), eq(accounts.providerId, 'credential')))
      .limit(1)

    if (existingAccount[0]) {
      await tx
        .update(accounts)
        .set({ password: hashedPassword, updatedAt: now })
        .where(eq(accounts.id, existingAccount[0].id))
    } else {
      await tx.insert(accounts).values({
        id: randomUUID(),
        accountId: targetUserId,
        providerId: 'credential',
        userId: targetUserId,
        password: hashedPassword,
        createdAt: now,
        updatedAt: now,
      })
    }

    // Aktifkan kembali status wajib ganti kata sandi dan hentikan seluruh sesi login aktif akun tersebut
    const updatedUsers = await tx
      .update(users)
      .set({ mustChangePassword: true, updatedAt: now })
      .where(eq(users.id, targetUserId))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        nip: users.nip,
        nisn: users.nisn,
        role: users.role,
        mustChangePassword: users.mustChangePassword,
        createdAt: users.createdAt,
      })

    await tx.delete(sessions).where(eq(sessions.userId, targetUserId))

    return updatedUsers[0]
  })

  const homeroomIds =
    updatedRow.role === 'guru' ? await getHomeroomTeacherIds([updatedRow.id]) : new Set<string>()

  return {
    ok: true,
    data: {
      user: mapUserRow(updatedRow, homeroomIds),
      generatedPassword,
      message:
        'Kata sandi baru berhasil di-generate. Salin kata sandi karena hanya ditampilkan satu kali.',
    },
  }
}
