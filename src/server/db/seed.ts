import { closeDb } from '@/server/db/client'
import { isAdminForceResetEnabled, seedInitialAdmin } from '@/server/db/seed-service'

// Skrip seed/reset sekali jalan: membuat atau mereset akun Admin pertama dari pengaturan lingkungan
// Kata sandi diperiksa dengan aturan passwordSchema yang sama dan tidak pernah dicetak di log.
async function runSeed() {
  const forceReset = process.argv.includes('--force-reset') || isAdminForceResetEnabled()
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
