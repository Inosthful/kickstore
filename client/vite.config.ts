/// <reference types="vitest/config" />
import vue from '@vitejs/plugin-vue'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'

// en dev seulement : la page /lab envoie les vignettes rendues en WebGL,
// on les écrit dans public/models pour les servir en statique
function thumbnailWriter(): Plugin {
  const dir = fileURLToPath(new URL('./public/models', import.meta.url))
  return {
    name: 'kickstore-thumbnails',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__thumbs/', (req, res) => {
        const slug = (req.url ?? '').replace(/^\//, '')
        if (req.method !== 'POST' || !/^[a-z0-9-]+$/.test(slug)) {
          res.statusCode = 400
          return res.end()
        }
        let body = ''
        req.on('data', (chunk) => (body += chunk))
        req.on('end', async () => {
          mkdirSync(dir, { recursive: true })
          const png = Buffer.from(body.replace(/^data:image\/png;base64,/, ''), 'base64')
          // sharp vient de gltf-transform, installé à la racine du mono-repo : on l'importe
          // sans le typer pour que le build du client seul (image Docker) ne le cherche pas,
          // et on garde le png si jamais il manque
          const sharpModule = 'sharp'
          const sharp = await import(sharpModule).then((m) => m.default).catch(() => null)
          if (sharp) await sharp(png).resize(800).webp({ quality: 84 }).toFile(`${dir}/${slug}.webp`)
          else writeFileSync(`${dir}/${slug}.png`, png)
          res.end('ok')
        })
      })
    },
  }
}

// CSP posée dans index.html au build : elle suit le front partout (nginx, Vercel, preview)
// et autorise l'api dont l'URL est connue à ce moment-là
function contentSecurityPolicy(apiUrl = ''): Plugin {
  const policy = [
    "default-src 'self'",
    // le décodeur Draco est du WebAssembly, lancé par three.js dans un worker créé depuis un blob
    "script-src 'self' 'wasm-unsafe-eval'",
    "worker-src 'self' blob:",
    "style-src 'self' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    "img-src 'self' data: blob:",
    `connect-src 'self' blob: data: ${apiUrl}`.trim(),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')

  return {
    name: 'kickstore-csp',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [vue(), thumbnailWriter(), contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_API_URL)],
  server: {
    // le ":" dans le nom du dossier parent fait échouer la vérification fs.allow
    fs: { strict: false },
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/{unit,integration}/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,vue}'],
      // le rendu 3D, les vues et le routeur sont couverts par les tests e2e
      exclude: [
        'src/three/**',
        'src/views/**',
        'src/components/SneakerViewer.vue',
        'src/components/HeroShowcase.vue',
        'src/main.ts',
        'src/router.ts',
        'src/App.vue',
      ],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
}))
