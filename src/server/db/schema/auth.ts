import { boolean, index, pgEnum, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core'

// Daftar peran akun sesuai PRD bagian 6 dan ARCHITECTURE bagian 4
// Wali Kelas bukan peran akun, melainkan ditentukan dari kolom wali_kelas_id di tabel kelas
export const userRoleEnum = pgEnum('peran_pengguna', [
  'admin',
  'kepala_sekolah',
  'guru',
  'siswa',
])

// Tabel users digabung dengan tabel pengguna milik Better Auth (satu sistem akun)
export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    name: text('nama').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_terverifikasi').notNull().default(false),
    image: text('foto'),
    // Kolom tambahan Kasiaar sesuai ERD & PRD
    nip: varchar('nip', { length: 30 }),
    // NISN unik untuk menghubungkan akun siswa ke tabel siswa dan login memakai NISN
    nisn: varchar('nisn', { length: 20 }).unique(),
    role: userRoleEnum('peran').notNull().default('guru'),
    mustChangePassword: boolean('wajib_ganti_kata_sandi').notNull().default(true),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('users_peran_idx').on(table.role)],
)

// Tabel sesi login Better Auth
export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('kedaluwarsa_pada', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text('alamat_ip'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
)

// Tabel kredensial akun Better Auth (menyimpan kata sandi terenkripsi)
export const accounts = pgTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('accounts_user_id_idx').on(table.userId)],
)

// Tabel verifikasi bawaan Better Auth
export const verifications = pgTable(
  'verifications',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('kedaluwarsa_pada', { withTimezone: true }).notNull(),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('verifications_identifier_idx').on(table.identifier)],
)
