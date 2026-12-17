import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defaultClientConditions, defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command, isPreview, mode }) => {
  const envDir = fileURLToPath(new URL('../../', import.meta.url))
  const env = loadEnv(mode, envDir, ['CONTROLLER_', 'PORT'])
  const { CONTROLLER_TLS_CERT: certPath, CONTROLLER_TLS_KEY: keyPath } = env
  const isDevServer = command === 'serve' && !isPreview

  if (isDevServer && Boolean(certPath) !== Boolean(keyPath)) {
    throw new Error('Set both CONTROLLER_TLS_CERT and CONTROLLER_TLS_KEY to enable controller HTTPS.')
  }

  return {
    server: {
      host: env.CONTROLLER_HOST || 'localhost',
      port: Number(env.CONTROLLER_PORT || '5174'),
      strictPort: true,
      https: isDevServer && certPath && keyPath ? {
        cert: readFileSync(resolve(envDir, certPath)),
        key: readFileSync(resolve(envDir, keyPath)),
      } : undefined,
      proxy: isDevServer ? {
        '/socket.io': {
          target: `http://127.0.0.1:${env.PORT || '3000'}`,
          ws: true,
        },
      } : undefined,
    },
    resolve: {
      conditions: ['source', ...defaultClientConditions],
    },
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
    ],
  }
})
