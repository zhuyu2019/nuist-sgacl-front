import { resolve } from 'path'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'

export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      imports: ['vue', 'vue-router', 'pinia', '@vueuse/core'],
      dts: resolve(__dirname, 'src/renderer/src/types/import/auto-imports.d.ts'),
      eslintrc: {
        enabled: true,
        filepath: './.auto-import.json',
        globalsPropValue: true
      }
    })
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src/renderer/src'),
      '@views': resolve(__dirname, 'src/renderer/src/views'),
      '@imgs': resolve(__dirname, 'src/renderer/src/assets/images'),
      '@icons': resolve(__dirname, 'src/renderer/src/assets/icons'),
      '@utils': resolve(__dirname, 'src/renderer/src/utils'),
      '@stores': resolve(__dirname, 'src/renderer/src/store'),
      '@styles': resolve(__dirname, 'src/renderer/src/assets/styles'),
      '@renderer': resolve(__dirname, 'src/renderer/src'),
      '@shared': resolve(__dirname, 'src/shared')
    }
  },
  define: {
    __APP_VERSION__: JSON.stringify('1.0.0')
  },
  test: {
    environment: 'jsdom',
    environmentOptions: {
      vue: {}
    }
  }
})
