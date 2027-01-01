import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/web-studio/',
  plugins: [
    react(),
    VitePWA({
      base: '/web-studio/',
      scope: '/web-studio/',
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png'],
      manifest: {
        id: '/web-studio/',
        name: 'Web Studio',
        short_name: 'Web Studio',
        description: 'iPhone 13 Code Editor, ZIP Project Restorer & Multi-Language Web Runtime',
        start_url: '/web-studio/',
        scope: '/web-studio/',
        display: 'standalone',
        background_color: '#0A0E14',
        theme_color: '#0A0E14',
        lang: 'ar',
        icons: [
          { src: '/web-studio/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/web-studio/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/web-studio/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        modifyURLPrefix: { '': '/web-studio/' },
        navigateFallback: '/web-studio/index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: []
      }
    })
  ],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true
  },
  build: {
    target: ['es2020', 'safari15'],
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            id.includes('@codemirror/view') ||
            id.includes('@codemirror/state') ||
            id.includes('@codemirror/commands') ||
            id.includes('@codemirror/search') ||
            id.includes('@codemirror/theme-one-dark') ||
            id.includes('/codemirror/')
          ) {
            return 'vendor-codemirror-core';
          }
          if (id.includes('sucrase')) return 'vendor-sucrase';
          if (id.includes('fflate')) return 'vendor-fflate';
          if (id.includes('lucide-react')) return 'vendor-icons';
          if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'vendor-react';
          return undefined;
        }
      }
    }
  },
  test: {
    environment: 'jsdom',
    globals: true
  }
});
