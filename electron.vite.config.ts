import { resolve } from 'path'
import { defineConfig, loadEnv } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
import ElementPlus from 'unplugin-element-plus/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { readFileSync } from 'fs'

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'))
const appVersion = pkg.version

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const { VITE_API_PROXY_URL } = env

  return {
    main: {},
    preload: {},
    renderer: {
      define: {
        __APP_VERSION__: JSON.stringify(appVersion)
      },
      server: {
        hmr: {
          overlay: true
        },
        watch: {
          ignored: ['**/node_modules/**', '**/.git/**']
        },
        proxy: {
          '/api': {
            target: VITE_API_PROXY_URL,
            changeOrigin: true
          }
        }
      },
      resolve: {
        alias: {
          '@': resolve('src/renderer/src'),
          '@views': resolve('src/renderer/src/views'),
          '@imgs': resolve('src/renderer/src/assets/images'),
          '@icons': resolve('src/renderer/src/assets/icons'),
          '@utils': resolve('src/renderer/src/utils'),
          '@stores': resolve('src/renderer/src/store'),
          '@styles': resolve('src/renderer/src/assets/styles'),
          '@renderer': resolve('src/renderer/src')
        }
      },
      plugins: [
        vue(),
        tailwindcss(),
        AutoImport({
          imports: ['vue', 'vue-router', 'pinia', '@vueuse/core'],
          dts: resolve(__dirname, 'src/renderer/src/types/import/auto-imports.d.ts'),
          resolvers: [ElementPlusResolver()],
          eslintrc: {
            enabled: true,
            filepath: './.auto-import.json',
            globalsPropValue: true
          }
        }),
        Components({
          dts: resolve(__dirname, 'src/renderer/src/types/import/components.d.ts'),
          resolvers: [ElementPlusResolver()]
        }),
        ElementPlus({
          useSource: true
        })
      ],
      optimizeDeps: {
        include: [
          'vue',
          'vue-router',
          'pinia',
          '@vueuse/core',
          'element-plus/es',
          'element-plus/es/components/*/style/css',
          'element-plus/es/components/*/style/index',
          'echarts/core',
          'echarts/charts',
          'echarts/components',
          'echarts/renderers',
          'xlsx',
          'crypto-js',
          'file-saver',
          'vue-img-cutter'
        ]
      },
      css: {
        preprocessorOptions: {
          scss: {
            additionalData: `
              @use "@styles/core/el-light.scss" as *;
              @use "@styles/core/mixin.scss" as *;
            `
          }
        }
      }
    }
  }
})
