import { fileURLToPath } from 'node:url'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defaultClientConditions, defineConfig, loadEnv } from 'vite'


export default defineConfig(({ mode }) => {
  const envDir = fileURLToPath(new URL('../../', import.meta.url))
  const env = loadEnv(mode, envDir, 'CONSOLE_')

  return {
    server: {
      host: env.CONSOLE_HOST || 'localhost',
      port: Number(env.CONSOLE_PORT || '5173'),
      strictPort: true,
    },
    resolve: {
      conditions: ['source', ...defaultClientConditions],
    },
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] })
    ],
  }
})
