import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { users } from './auth'

export const semesterEnum = pgEnum('semester_ajaran', ['ganjil', 'genap'])

export const genderEnum = pgEnum('jenis_kelamin', ['L', 'P'])

export const remedialRuleEnum = pgEnum('aturan_remedial', ['ganti_nilai_awal', 'batas_maksimal'])

// Tabel tahun_ajaran: hanya satu tahun ajaran yang boleh aktif (dijaga partial unique index)
export const academicYears = pgTable(
  'tahun_ajaran',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('nama', { length: 50 }).notNull(),
    semester: semesterEnum('semester').notNull(),
    startDate: date('tanggal_mulai'),
    endDate: date('tanggal_selesai'),
    isActive: boolean('aktif').notNull().default(false),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('tahun_ajaran_nama_semester_unik_idx').on(table.name, table.semester),
    // Pengaman database: maksimal hanya satu baris dengan aktif = true
    uniqueIndex('tahun_ajaran_hanya_satu_aktif_idx')
      .on(table.isActive)
      .where(sql`${table.isActive} = true`),
  ],
)

// Tabel kelas: menyimpan wali_kelas_id yang menentukan status Wali Kelas
export const classes = pgTable(
  'kelas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('nama', { length: 50 }).notNull(),
    gradeLevel: varchar('tingkat', { length: 20 }).notNull(),
    academicYearId: uuid('tahun_ajaran_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'restrict' }),
    homeroomTeacherId: text('wali_kelas_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('kelas_nama_tahun_ajaran_unik_idx').on(table.name, table.academicYearId),
    index('kelas_wali_kelas_idx').on(table.homeroomTeacherId),
    index('kelas_tahun_wali_kelas_idx').on(table.academicYearId, table.homeroomTeacherId),
  ],
)

// Tabel mata_pelajaran
export const subjects = pgTable('mata_pelajaran', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('kode', { length: 30 }).notNull().unique(),
  name: varchar('nama', { length: 120 }).notNull(),
  createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
})

// Tabel siswa: NISN wajib unik dan menjadi penghubung ke akun siswa
export const students = pgTable(
  'siswa',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    nisn: varchar('nisn', { length: 20 }).notNull().unique(),
    name: varchar('nama', { length: 150 }).notNull(),
    gender: genderEnum('jenis_kelamin').notNull(),
    isActive: boolean('aktif').notNull().default(true),
    userId: text('user_id')
      .unique()
      .references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('siswa_nama_idx').on(table.name),
    index('siswa_aktif_nama_idx').on(table.isActive, table.name),
  ],
)

// Tabel anggota_kelas: memisahkan siswa dan kelas per tahun ajaran agar arsip nilai & absensi tetap utuh
export const classMembers = pgTable(
  'anggota_kelas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('siswa_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    classId: uuid('kelas_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    academicYearId: uuid('tahun_ajaran_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'restrict' }),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('anggota_kelas_siswa_tahun_unik_idx').on(table.studentId, table.academicYearId),
    index('anggota_kelas_kelas_idx').on(table.classId),
    index('anggota_kelas_tahun_kelas_siswa_idx').on(
      table.academicYearId,
      table.classId,
      table.studentId,
    ),
  ],
)

// Tabel pengampu_mapel: pusat relasi penugasan guru + kelas + mata pelajaran + tahun ajaran
export const subjectAssignments = pgTable(
  'pengampu_mapel',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    teacherId: text('guru_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    classId: uuid('kelas_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    subjectId: uuid('mata_pelajaran_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'restrict' }),
    academicYearId: uuid('tahun_ajaran_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'restrict' }),
    targetMeetings: integer('target_pertemuan'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('pengampu_mapel_kelas_mapel_tahun_unik_idx').on(
      table.classId,
      table.subjectId,
      table.academicYearId,
    ),
    index('pengampu_mapel_guru_idx').on(table.teacherId),
    index('pengampu_mapel_tahun_guru_idx').on(table.academicYearId, table.teacherId),
    index('pengampu_mapel_tahun_kelas_idx').on(table.academicYearId, table.classId),
    check(
      'pengampu_mapel_target_pertemuan_check',
      sql`${table.targetMeetings} IS NULL OR (${table.targetMeetings} >= 1 AND ${table.targetMeetings} <= 200)`,
    ),
  ],
)

// Tabel pengaturan_sekolah (satu baris): tidak mengisi nilai bawaan untuk rentang nilai, ketuntasan, remedial, dan aturan Sakit/Izin
export const schoolSettings = pgTable(
  'pengaturan_sekolah',
  {
    id: smallint('id').primaryKey().default(1),
    schoolName: varchar('nama_sekolah', { length: 200 }),
    educationLevel: varchar('jenjang', { length: 50 }),
    schoolDaysPerWeek: smallint('hari_masuk_per_minggu').notNull().default(5),
    minScore: numeric('nilai_min', { precision: 6, scale: 2 }),
    maxScore: numeric('nilai_max', { precision: 6, scale: 2 }),
    passingGrade: numeric('batas_ketuntasan', { precision: 6, scale: 2 }),
    enrichmentThreshold: numeric('batas_pengayaan', { precision: 6, scale: 2 }),
    remedialRule: remedialRuleEnum('aturan_remedial'),
    remedialMaxScore: numeric('nilai_maksimal_remedial', { precision: 6, scale: 2 }),
    sickCountsAsPresent: boolean('sakit_dihitung_hadir'),
    excusedCountsAsPresent: boolean('izin_dihitung_hadir'),
    // Pengaturan unggah file seragam (Bank Materi Ajar & Perangkat Ajar) — tanpa kredensial rahasia
    uploadEnabled: boolean('unggah_file_aktif'),
    uploadProvider: varchar('penyedia_unggah', { length: 20 }),
    uploadMaxSizeMb: smallint('batas_ukuran_unggah_mb'),
    uploadAllowedFormats: jsonb('format_unggah_diizinkan').$type<string[]>(),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('pengaturan_sekolah_satu_baris_check', sql`${table.id} = 1`),
    check(
      'pengaturan_sekolah_hari_masuk_check',
      sql`${table.schoolDaysPerWeek} IN (5, 6)`,
    ),
    check(
      'pengaturan_sekolah_penyedia_unggah_check',
      sql`${table.uploadProvider} IS NULL OR ${table.uploadProvider} IN ('auto', 'supabase', 'r2')`,
    ),
    check(
      'pengaturan_sekolah_batas_ukuran_unggah_check',
      sql`${table.uploadMaxSizeMb} IS NULL OR (${table.uploadMaxSizeMb} >= 1 AND ${table.uploadMaxSizeMb} <= 4)`,
    ),
  ],
)
