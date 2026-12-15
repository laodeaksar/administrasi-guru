import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { apiApp } from '@/server/app'
import {
  assertAuthSecretConfiguredInProduction,
  buildTrustedOrigins,
  isRequestOriginTrusted,
  MissingAuthSecretError,
} from '@/server/auth'
import { isDatabaseSchemaMissingError } from '@/server/db/bootstrap'
import {
  extractClientIp,
  formatRetryAfterMessage,
  maskLoginIdentifier,
} from '@/server/modules/auth/rate-limit'
import { buildSecurityHeaders } from '@/server/security/headers'
import { passwordSchema } from '@/shared/schemas/password'

// Pengujian otomatis aturan keamanan inti Fase 1 & Fase 2 (dijalankan di CI setiap push/PR)

function withTempEnv(
  overrides: Record<string, string | undefined>,
  fn: () => Promise<void> | void,
): Promise<void> {
  const backup = new Map<string, string | undefined>()
  for (const [key, value] of Object.entries(overrides)) {
    backup.set(key, process.env[key])
    if (value === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = value
    }
  }

  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const [key, prev] of backup.entries()) {
        if (prev === undefined) {
          delete process.env[key]
        } else {
          process.env[key] = prev
        }
      }
    })
}

describe('Keamanan Kesehatan Sistem & Diagnostik (1.2 & 2.1)', () => {
  it('GET /api/kesehatan publik hanya mengembalikan { ok } tanpa membocorkan detail internal', async () => {
    const res = await apiApp.fetch(new Request('http://localhost:3000/api/kesehatan'))
    const body = (await res.json()) as Record<string, unknown>

    assert.deepEqual(Object.keys(body), ['ok'])
    assert.equal(typeof body.ok, 'boolean')
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  })

  it('GET /api/kesehatan/diagnostik menolak permintaan tanpa login dengan 401', async () => {
    const res = await apiApp.fetch(new Request('http://localhost:3000/api/kesehatan/diagnostik'))
    assert.equal(res.status, 401)
  })

  it('Mendeteksi error skema PostgreSQL belum termigrasi (42P01 & 42703) termasuk nested cause', () => {
    assert.equal(isDatabaseSchemaMissingError({ code: '42P01' }), true)
    assert.equal(isDatabaseSchemaMissingError({ cause: { code: '42703' } }), true)
    assert.equal(isDatabaseSchemaMissingError({ code: '23505' }), false)
    assert.equal(isDatabaseSchemaMissingError(new Error('network error')), false)
  })
})

describe('Kunci Sesi Produksi & Origin Tepercaya (1.3, 1.5, 2.2)', () => {
  it('Gagal tegas (fail-fast) jika BETTER_AUTH_SECRET kosong di produksi', async () => {
    await withTempEnv(
      {
        NODE_ENV: 'production',
        BETTER_AUTH_SECRET: undefined,
        BETTER_AUTH_URL: 'https://kasiaar.sekolah.sch.id',
        APP_URL: undefined,
        TRUSTED_ORIGINS: undefined,
      },
      async () => {
        assert.throws(() => assertAuthSecretConfiguredInProduction(), MissingAuthSecretError)

        const healthRes = await apiApp.fetch(
          new Request('https://kasiaar.sekolah.sch.id/api/kesehatan'),
        )
        assert.equal(healthRes.status, 503)
        assert.deepEqual(await healthRes.json(), { ok: false })

        const sesiRes = await apiApp.fetch(
          new Request('https://kasiaar.sekolah.sch.id/api/autentikasi/sesi'),
        )
        assert.equal(sesiRes.status, 500)
        const body = (await sesiRes.json()) as { code?: string }
        assert.equal(body.code, 'AUTH_SECRET_NOT_CONFIGURED')
      },
    )
  })

  it('Mengunci origin tepercaya di produksi dan menolak localhost, origin asing, dan mutasi cookie tanpa Origin', async () => {
    await withTempEnv(
      {
        NODE_ENV: 'production',
        BETTER_AUTH_SECRET: 'test-secret-with-at-least-32-characters-123456',
        BETTER_AUTH_URL: 'https://kasiaar.sekolah.sch.id',
        APP_URL: undefined,
        TRUSTED_ORIGINS: 'https://admin.sekolah.sch.id',
        VERCEL: undefined,
        VERCEL_ENV: undefined,
        VERCEL_URL: undefined,
        VERCEL_BRANCH_URL: undefined,
        VERCEL_PROJECT_PRODUCTION_URL: undefined,
      },
      async () => {
        const trusted = buildTrustedOrigins()
        assert.deepEqual(trusted, [
          'https://kasiaar.sekolah.sch.id',
          'https://admin.sekolah.sch.id',
        ])

        // Tolak localhost di produksi
        assert.equal(
          isRequestOriginTrusted(new Headers({ origin: 'http://localhost:3000' })),
          false,
        )

        // Tolak origin asing meskipun Host / X-Forwarded-Host dipalsukan
        assert.equal(
          isRequestOriginTrusted(
            new Headers({
              origin: 'https://evil.example',
              host: 'evil.example',
              'x-forwarded-host': 'evil.example',
            }),
          ),
          false,
        )

        // Tolak mutasi membawa cookie di produksi tanpa Origin / Sec-Fetch-Site same-origin
        assert.equal(
          isRequestOriginTrusted(new Headers({ cookie: 'better-auth.session_token=abc' })),
          false,
        )

        // Terima mutasi same-origin dengan Origin resmi
        assert.equal(
          isRequestOriginTrusted(new Headers({ origin: 'https://kasiaar.sekolah.sch.id' })),
          true,
        )
        assert.equal(
          isRequestOriginTrusted(new Headers({ origin: 'https://admin.sekolah.sch.id' })),
          true,
        )

        const evilMutation = await apiApp.fetch(
          new Request('https://kasiaar.sekolah.sch.id/api/autentikasi/keluar', {
            method: 'POST',
            headers: {
              origin: 'https://evil.example',
              'x-forwarded-host': 'evil.example',
            },
          }),
        )
        assert.equal(evilMutation.status, 403)

        const cookieNoOriginMutation = await apiApp.fetch(
          new Request('https://kasiaar.sekolah.sch.id/api/autentikasi/keluar', {
            method: 'POST',
            headers: {
              cookie: 'better-auth.session_token=abc',
            },
          }),
        )
        assert.equal(cookieNoOriginMutation.status, 403)

        const validMutation = await apiApp.fetch(
          new Request('https://kasiaar.sekolah.sch.id/api/autentikasi/keluar', {
            method: 'POST',
            headers: {
              origin: 'https://kasiaar.sekolah.sch.id',
            },
          }),
        )
        assert.equal(validMutation.status, 200)
      },
    )
  })
})

describe('Header Keamanan HTTP & Log Audit (2.3 & 2.4)', () => {
  it('Memasang seluruh header keamanan HTTP produksi termasuk frame-ancestors none & X-Frame-Options DENY', () => {
    const prodHeaders = buildSecurityHeaders({ isProduction: true })
    assert.equal(prodHeaders['X-Content-Type-Options'], 'nosniff')
    assert.equal(prodHeaders['Referrer-Policy'], 'strict-origin-when-cross-origin')
    assert.equal(prodHeaders['X-Frame-Options'], 'DENY')
    assert.ok(prodHeaders['Strict-Transport-Security']?.includes('max-age=31536000'))
    assert.ok(
      prodHeaders['Content-Security-Policy-Report-Only']?.includes("frame-ancestors 'none'"),
    )
  })

  it('Endpoint /api/audit-log menolak akses tanpa login (401) dan tidak menyediakan rute ubah/hapus', async () => {
    const getRes = await apiApp.fetch(new Request('http://localhost:3000/api/audit-log'))
    assert.equal(getRes.status, 401)

    const delRes = await apiApp.fetch(
      new Request('http://localhost:3000/api/audit-log/123', {
        method: 'DELETE',
        headers: { origin: 'http://localhost:3000' },
      }),
    )
    assert.equal(delRes.status, 401)
  })
})

describe('Pembatasan Login & Kebijakan Kata Sandi (1.4)', () => {
  it('Mengekstrak IP dengan aman dan menyamarkan pengenal pada log pemantauan', () => {
    assert.equal(
      extractClientIp(new Headers({ 'x-vercel-forwarded-for': '203.0.113.10, 10.0.0.1' })),
      '203.0.113.10',
    )
    assert.equal(maskLoginIdentifier('admin@sekolah.sch.id'), 'ad***@sekolah.sch.id')
    assert.equal(maskLoginIdentifier('0012345678'), '***5678')
    assert.ok(formatRetryAfterMessage(60).includes('1 menit'))
    assert.ok(formatRetryAfterMessage(45).includes('45 detik'))
  })

  it('Menegakkan 5 syarat keamanan kata sandi secara konsisten', () => {
    assert.equal(passwordSchema.safeParse('lemah123').success, false)
    assert.equal(passwordSchema.safeParse('TanpaSimbol1').success, false)
    assert.equal(passwordSchema.safeParse('Kuat@1234').success, true)
  })
})
