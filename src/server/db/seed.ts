import { closeDb } from '@/server/db/client'
import { seedInitialAdmin } from '@/server/db/seed-service'

// Skrip seed/reset sekali jalan:
// - `npm run db:seed` selalu idempoten (hanya membuat Admin pertama bila belum ada)
// - `npm run db:reset-admin` (--force-reset) mereset kredensial Admin secara eksplisit
// Kata sandi diperiksa dengan aturan passwordSchema yang sama dan tidak pernah dicetak di log.
async function runSeed() {
  const forceReset = process.argv.includes('--force-reset')
  const result = await seedInitialAdmin({ forceReset })

  if (!result.ok) {
    console.error(`[Seed] ${result.message}`)
    if (result.issues) {
      for (const issue of result.issues) {
        console.error(`  - ${issue}`)
      }
    }
    process.exitCode = 1
    return
  }

  console.log(`[Seed] ${result.message}`)
}

runSeed()
  .catch((error) => {
    console.error(
      '[Seed] Gagal menjalankan seed:',
      error instanceof Error ? error.message : 'Unknown error',
    )
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
