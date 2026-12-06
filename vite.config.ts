import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

// Konfigurasi Vite dengan TanStack Start, Nitro, Tailwind CSS v4, dan React (Oxc React Compiler)
export default defineConfig({
  plugins: [
    tailwindcss(),
    tanstackStart(),
    nitro(),
    react({
      compiler: {
        compilationMode: 'infer',
        reportDiagnostics: true,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
})
