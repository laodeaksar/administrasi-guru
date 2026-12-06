import { resolveConfig } from 'vite'

// Memicu plugin generator TanStack Start dari vite.config.ts untuk memperbarui src/routeTree.gen.ts tanpa bundling penuh
await resolveConfig({}, 'build')
console.info('[Kasiaar] src/routeTree.gen.ts berhasil diperbarui.')
