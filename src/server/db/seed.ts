import { closeDb } from '@/server/db/client'
import { seedInitialAdmin } from '@/server/db/seed-service'

// Skrip seed sekali jalan: membuat akun Admin pertama dari pengaturan lingkungan
// Kata sandi diperiksa dengan aturan passwordSchema yang sama dan tidak pernah dicetak di log.
async function runSeed() {
  const result = await seedInitialAdmin()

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
