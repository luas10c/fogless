import svgr from '@svgr/rollup'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react({ compiler: true }),
    tailwindcss(),
    svgr({
      icon: true
    })
  ],
  resolve: {
    tsconfigPaths: true
  },

  test: {
    environment: 'happy-dom',
    setupFiles: ['tests/setup.ts'],
    include: ['src/**/*.{spec,test}.{ts,tsx}'],

    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],

      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.d.ts',
        'src/**/index.{ts,tsx}',

        'src/app.tsx',
        'src/main.tsx',
        'src/router.tsx',

        'src/layouts/**'
      ],

      thresholds: {
        branches: 90,
        functions: 90,
        lines: 90,
        statements: 90
      }
    }
  },

  base: './',
  build: {
    outDir: 'dist/assets',
    emptyOutDir: true,
    manifest: true,
    rollupOptions: {
      input: 'src/main.tsx',
      output: {
        entryFileNames: 'client.[hash].js',
        chunkFileNames: 'chunk.[hash].js',
        assetFileNames: '[name].[hash][extname]',
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react'
          }
          if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) {
            return 'vendor-motion'
          }
          if (id.includes('node_modules/@tanstack/highlight')) {
            return 'vendor-highlight'
          }
          if (id.includes('node_modules/@tanstack/react-hotkeys') || id.includes('node_modules/@tanstack/hotkeys')) {
            return 'vendor-hotkeys'
          }
          if (id.includes('node_modules/i18next') || id.includes('node_modules/react-i18next')) {
            return 'vendor-i18n'
          }
          return undefined
        }
      }
    }
  }
})
