import { resolve } from 'path'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src/renderer/src'),
      '@views': resolve(__dirname, 'src/renderer/src/views'),
      '@imgs': resolve(__dirname, 'src/renderer/src/assets/images'),
      '@icons': resolve(__dirname, 'src/renderer/src/assets/icons'),
      '@utils': resolve(__dirname, 'src/renderer/src/utils'),
      '@stores': resolve(__dirname, 'src/renderer/src/store'),
      '@styles': resolve(__dirname, 'src/renderer/src/assets/styles'),
      '@renderer': resolve(__dirname, 'src/renderer/src')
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
