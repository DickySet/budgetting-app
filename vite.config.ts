import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

/** Identitas build: versi package.json + commit (dari Vercel, atau git lokal) + waktu build. Tampil di menu Atur. */
const git = (cmd: string) => {
  try {
    return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
}
const VERSI = {
  versi: JSON.parse(readFileSync('package.json', 'utf8')).version as string,
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || git('rev-parse HEAD')).slice(0, 7),
  pesan: (process.env.VERCEL_GIT_COMMIT_MESSAGE || git('log -1 --format=%s')).split(/\r?\n/)[0].slice(0, 80),
  dibangun: new Date().toISOString()
}

export default defineConfig({
  define: { __VERSI__: JSON.stringify(VERSI) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt', // versi baru menunggu tombol "Perbarui" (lib/versi.ts)
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}', '**/*latin*.woff2'],
        importScripts: ['push-sw.js'], // notifikasi (public/push-sw.js)
        navigateFallbackDenylist: [/^\/api\//]
      },
      manifest: {
        name: 'Neraca',
        short_name: 'Neraca',
        description: 'Keuangan keluarga, dicatat berdua',
        lang: 'id',
        start_url: '/',
        display: 'standalone',
        background_color: '#faf6ef',
        theme_color: '#24150d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
})
