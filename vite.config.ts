import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// @ts-expect-error módulo de servidor em JavaScript
import spotifySearch from './server/vite-plugin.mjs'

export default defineConfig({
  plugins: [react(), spotifySearch()],
  server: { port: 5173, open: true },
  build: {
    target: 'es2022',
    // o cenário 3D é grande (Three.js), mas só carrega depois da abertura, em separado
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      // bibliotecas em arquivos próprios: carregam em paralelo e ficam em cache entre versões
      output: { manualChunks: { react: ['react', 'react-dom'], animacao: ['gsap', 'gsap/ScrollTrigger', 'lenis'] } },
    },
  },
})
