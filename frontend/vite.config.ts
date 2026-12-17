import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const target = env.VITE_API_TARGET?.trim()

  return {
    plugins: [react()],
    server: {
      port: 5173,
      ...(target
        ? {
            proxy: {
              '/api': {
                target,
                changeOrigin: true,
              },
            },
          }
        : {}),
    },
  }
})
