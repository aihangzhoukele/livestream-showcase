import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4381',
        changeOrigin: true,
        configure(p) {
          p.on('proxyReq', (request, source) => {
            if (source.headers.origin === 'http://' + source.headers.host)
              request.setHeader('origin', 'http://127.0.0.1:4381')
          })
        },
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/')) {
            if (/meyda|fft-js|fast-dice/.test(id)) return 'analysis'
            if (/tonal|tonejs/.test(id)) return 'harmony'
            if (/wavesurfer/.test(id)) return 'waves'
            if (/react-dom|scheduler/.test(id)) return 'react'
          }
        },
      },
    },
  },
})
