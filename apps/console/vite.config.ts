import { fileURLToPath } from 'node:url'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defaultClientConditions, defineConfig, loadEnv } from 'vite'


export default defineConfig(({ mode }) => {
  const envDir = fileURLToPath(new URL('../../', import.meta.url))
  const env = loadEnv(mode, envDir, ['CONSOLE_', 'CONTROLLER_'])

  return {
    define: {
      'import.meta.env.CONTROLLER_JOIN_HOST': JSON.stringify(env.CONTROLLER_HOST || ''),
      'import.meta.env.CONTROLLER_JOIN_PROTOCOL': JSON.stringify(
        env.CONTROLLER_TLS_CERT && env.CONTROLLER_TLS_KEY ? 'https:' : 'http:',
      ),
    },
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
