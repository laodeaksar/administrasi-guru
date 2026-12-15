import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'
import { apiApp } from '@/server/app'
import { setSessionResolverForTests } from '@/server/middleware/auth'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { AuthSession } from '@/shared/types/auth'

// Pengujian otomatis matriks hak akses peran (RBAC) & penjaga global pada 20 modul API (Fase 3.1)

const SAMPLE_UUID = '00000000-0000-4000-8000-000000000001'

function createMockSession(
  role: UserRole,
  options?: { mustChangePassword?: boolean; isHomeroomTeacher?: boolean },
): AuthSession {
  return {
    sessionId: `test-session-${role}`,
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    user: {
      id: `test-user-${role}`,
      name: `Pengguna Uji ${role}`,
      email: `${role}@sekolah.sch.id`,
      nip: role === USER_ROLES.STUDENT ? null : '198001012005011001',
      nisn: role === USER_ROLES.STUDENT ? '0012345678' : null,
      role,
      mustChangePassword: options?.mustChangePassword ?? false,
      isHomeroomTeacher: options?.isHomeroomTeacher ?? false,
    },
  }
}

function makeApiRequest(method: string, path: string): Request {
  const headers: Record<string, string> = {
    origin: 'http://localhost:3000',
  }
  const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'DELETE'
  if (hasBody) {
    headers['content-type'] = 'application/json'
  }
  return new Request(`http://localhost:3000${path}`, {
    method,
    headers,
    ...(hasBody ? { body: JSON.stringify({}) } : {}),
  })
}

afterEach(() => {
  setSessionResolverForTests(null)
})

describe('Penjaga Global: Wajib Login, Wajib Ganti Kata Sandi, & Blokir Daftar Mandiri (3.1)', () => {
  const protectedEndpoints: Array<[string, string]> = [
    ['GET', '/api/kesehatan/diagnostik'],
    ['GET', '/api/audit-log'],
    ['GET', '/api/pengaturan/sekolah'],
    ['GET', '/api/pengaturan/tahun-ajaran'],
    ['GET', '/api/pengaturan/pengguna'],
    ['GET', '/api/pengaturan/kategori-penilaian'],
    ['GET', '/api/data-dasar/kelas'],
    ['GET', '/api/jadwal-mengajar'],
    ['GET', '/api/jurnal-mengajar'],
    ['GET', '/api/presensi'],
    ['GET', '/api/nilai'],
    ['GET', '/api/kelas-perwalian'],
    ['GET', '/api/catatan-sikap'],
    ['GET', '/api/kalender-akademik'],
    ['GET', '/api/bank-materi'],
    ['GET', '/api/perangkat-ajar'],
    ['GET', '/api/bank-soal'],
    ['GET', '/api/analisis-soal/opsi'],
    ['GET', '/api/supervisi'],
    ['GET', '/api/tugas'],
    ['GET', '/api/tugas-saya'],
    ['GET', '/api/dasbor'],
    ['GET', '/api/ekspor/nilai?format=pdf'],
  ]

  it('Menolak seluruh endpoint terlindungi dengan 401 saat belum login', async () => {
    setSessionResolverForTests(async () => null)

    for (const [method, path] of protectedEndpoints) {
      const res = await apiApp.fetch(makeApiRequest(method, path))
      assert.equal(res.status, 401, `${method} ${path} seharusnya mengembalikan 401 tanpa login`)
    }
  })

  it('Memblokir akses fitur dengan 403 PASSWORD_CHANGE_REQUIRED selama status wajib ganti sandi aktif', async () => {
    const roles: UserRole[] = [
      USER_ROLES.ADMIN,
      USER_ROLES.HEADMASTER,
      USER_ROLES.TEACHER,
      USER_ROLES.STUDENT,
    ]
    const sampledFeaturePaths = [
      '/api/dasbor',
      '/api/kalender-akademik',
      '/api/presensi',
      '/api/nilai',
      '/api/pengaturan/sekolah',
      '/api/tugas-saya',
    ]

    for (const role of roles) {
      setSessionResolverForTests(async () =>
        createMockSession(role, { mustChangePassword: true }),
      )

      for (const path of sampledFeaturePaths) {
        const res = await apiApp.fetch(makeApiRequest('GET', path))
        assert.equal(
          res.status,
          403,
          `Peran ${role} dengan mustChangePassword=true seharusnya ditolak 403 di ${path}`,
        )
        const body = (await res.json()) as { code?: string }
        assert.equal(body.code, 'PASSWORD_CHANGE_REQUIRED')
      }

      // Pengguna dengan mustChangePassword=true tetap diizinkan keluar dari sesi
      const logoutRes = await apiApp.fetch(makeApiRequest('POST', '/api/autentikasi/keluar'))
      assert.equal(logoutRes.status, 200)
    }
  })

  it('Menolak pendaftaran mandiri pada /api/auth/sign-up/* untuk siapa pun dengan 403', async () => {
    setSessionResolverForTests(async () => null)
    const anonRes = await apiApp.fetch(makeApiRequest('POST', '/api/auth/sign-up/email'))
    assert.equal(anonRes.status, 403)

    setSessionResolverForTests(async () => createMockSession(USER_ROLES.ADMIN))
    const adminRes = await apiApp.fetch(makeApiRequest('POST', '/api/auth/sign-up/email'))
    assert.equal(adminRes.status, 403)
  })
})

describe('Matriks Hak Akses Antar Peran di Server (Admin, Kepala Sekolah, Guru, Siswa) (3.1)', () => {
  interface ForbiddenMatrixRule {
    name: string
    method: string
    path: string
    forbiddenRoles: UserRole[]
  }

  const forbiddenMatrix: ForbiddenMatrixRule[] = [
    // Khusus Admin
    {
      name: 'Diagnostik sistem',
      method: 'GET',
      path: '/api/kesehatan/diagnostik',
      forbiddenRoles: [USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Pengaturan sekolah',
      method: 'GET',
      path: '/api/pengaturan/sekolah',
      forbiddenRoles: [USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Pengaturan tahun ajaran',
      method: 'POST',
      path: '/api/pengaturan/tahun-ajaran',
      forbiddenRoles: [USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Manajemen akun pengguna',
      method: 'POST',
      path: '/api/pengaturan/pengguna',
      forbiddenRoles: [USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Kelola kalender akademik',
      method: 'POST',
      path: '/api/pengaturan/kalender-akademik',
      forbiddenRoles: [USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Tulis data dasar kelas',
      method: 'POST',
      path: '/api/data-dasar/kelas',
      forbiddenRoles: [USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Baca data dasar kelas',
      method: 'GET',
      path: '/api/data-dasar/kelas',
      forbiddenRoles: [USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Tulis jadwal mengajar',
      method: 'POST',
      path: '/api/jadwal-mengajar',
      forbiddenRoles: [USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },

    // Khusus Admin & Kepala Sekolah (baca)
    {
      name: 'Log Audit Keamanan',
      method: 'GET',
      path: '/api/audit-log',
      forbiddenRoles: [USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Ringkasan supervisi digital',
      method: 'GET',
      path: '/api/supervisi',
      forbiddenRoles: [USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Ekspor laporan supervisi',
      method: 'GET',
      path: '/api/ekspor/supervisi?format=pdf',
      forbiddenRoles: [USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },

    // Khusus Kepala Sekolah (peninjau perangkat ajar)
    {
      name: 'Detail dokumen supervisi',
      method: 'GET',
      path: `/api/supervisi/dokumen/${SAMPLE_UUID}`,
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Persetujuan supervisi perangkat ajar',
      method: 'POST',
      path: `/api/supervisi/dokumen/${SAMPLE_UUID}/review`,
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },
    {
      name: 'Review perangkat ajar',
      method: 'POST',
      path: `/api/perangkat-ajar/${SAMPLE_UUID}/review`,
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.TEACHER, USER_ROLES.STUDENT],
    },

    // Khusus Guru (tulis / kelola)
    {
      name: 'Pengaturan kategori penilaian',
      method: 'PUT',
      path: '/api/pengaturan/kategori-penilaian',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.STUDENT],
    },
    {
      name: 'Simpan jurnal mengajar & presensi',
      method: 'POST',
      path: '/api/jurnal-mengajar/simpan',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.STUDENT],
    },
    {
      name: 'Buat asesmen nilai',
      method: 'POST',
      path: '/api/nilai/asesmen',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.STUDENT],
    },
    {
      name: 'Atur target pertemuan dasbor',
      method: 'PUT',
      path: '/api/dasbor/target-pertemuan',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.STUDENT],
    },
    {
      name: 'Kelas perwalian',
      method: 'GET',
      path: '/api/kelas-perwalian',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.STUDENT],
    },

    // Isolasi privasi Catatan Sikap & Konseling (Admin & Siswa dilarang keras)
    {
      name: 'Baca catatan sikap & konseling',
      method: 'GET',
      path: '/api/catatan-sikap',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.STUDENT],
    },
    {
      name: 'Tulis catatan sikap & konseling',
      method: 'POST',
      path: '/api/catatan-sikap',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.STUDENT],
    },

    // Isolasi Bank Materi (Admin dilarang, hanya Guru tulis)
    {
      name: 'Baca bank materi ajar',
      method: 'GET',
      path: '/api/bank-materi',
      forbiddenRoles: [USER_ROLES.ADMIN],
    },
    {
      name: 'Unggah bank materi ajar',
      method: 'POST',
      path: '/api/bank-materi',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.STUDENT],
    },

    // Isolasi Perangkat Ajar & Bank Soal & Kisi-Kisi (Admin & Siswa dilarang)
    {
      name: 'Baca perangkat ajar',
      method: 'GET',
      path: '/api/perangkat-ajar',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.STUDENT],
    },
    {
      name: 'Baca bank soal',
      method: 'GET',
      path: '/api/bank-soal',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.STUDENT],
    },
    {
      name: 'Ekspor kisi-kisi',
      method: 'GET',
      path: `/api/ekspor/kisi-kisi?blueprintId=${SAMPLE_UUID}&format=pdf`,
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.STUDENT],
    },

    // Isolasi Analisis Butir Soal (Siswa dilarang; Admin & Kepsek hanya baca)
    {
      name: 'Baca analisis butir soal',
      method: 'GET',
      path: '/api/analisis-soal/opsi',
      forbiddenRoles: [USER_ROLES.STUDENT],
    },
    {
      name: 'Ubah butir analisis soal',
      method: 'PUT',
      path: `/api/analisis-soal/${SAMPLE_UUID}/butir`,
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.STUDENT],
    },

    // Isolasi Tugas Online Guru vs Siswa
    {
      name: 'Kelola tugas online (sisi staf)',
      method: 'GET',
      path: '/api/tugas',
      forbiddenRoles: [USER_ROLES.STUDENT],
    },
    {
      name: 'Penilaian & penerbitan hasil tugas online',
      method: 'POST',
      path: `/api/tugas/${SAMPLE_UUID}/terbitkan-hasil`,
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.STUDENT],
    },
    {
      name: 'Daftar tugas saya (khusus Siswa)',
      method: 'GET',
      path: '/api/tugas-saya',
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER],
    },
    {
      name: 'Kumpulkan tugas saya (khusus Siswa)',
      method: 'POST',
      path: `/api/tugas-saya/${SAMPLE_UUID}/kumpulkan`,
      forbiddenRoles: [USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER],
    },
  ]

  it('Menolak seluruh peran yang tidak berwenang dengan 403 FORBIDDEN langsung di server', async () => {
    for (const rule of forbiddenMatrix) {
      for (const role of rule.forbiddenRoles) {
        setSessionResolverForTests(async () => createMockSession(role))
        const res = await apiApp.fetch(makeApiRequest(rule.method, rule.path))
        assert.equal(
          res.status,
          403,
          `[${rule.name}] Peran '${role}' seharusnya ditolak 403 pada ${rule.method} ${rule.path}, tetapi mendapat ${res.status}`,
        )
      }
    }
  })

  it('Log audit tidak dapat diubah atau dihapus meski oleh Admin (append-only)', async () => {
    setSessionResolverForTests(async () => createMockSession(USER_ROLES.ADMIN))

    for (const [method, path] of [
      ['POST', '/api/audit-log'],
      ['PUT', `/api/audit-log/${SAMPLE_UUID}`],
      ['PATCH', `/api/audit-log/${SAMPLE_UUID}`],
      ['DELETE', `/api/audit-log/${SAMPLE_UUID}`],
    ] as const) {
      const res = await apiApp.fetch(makeApiRequest(method, path))
      assert.equal(res.status, 404, `${method} ${path} tidak boleh tersedia di API audit log`)
    }
  })
})
