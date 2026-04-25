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
          'element-plus/es/components/avatar/style/css',
          'element-plus/es/components/avatar/style/index',
          'element-plus/es/components/breadcrumb/style/css',
          'element-plus/es/components/breadcrumb/style/index',
          'element-plus/es/components/button/style/css',
          'element-plus/es/components/button/style/index',
          'element-plus/es/components/card/style/css',
          'element-plus/es/components/card/style/index',
          'element-plus/es/components/checkbox/style/css',
          'element-plus/es/components/checkbox/style/index',
          'element-plus/es/components/col/style/css',
          'element-plus/es/components/col/style/index',
          'element-plus/es/components/collapse/style/css',
          'element-plus/es/components/collapse/style/index',
          'element-plus/es/components/collapse-item/style/css',
          'element-plus/es/components/collapse-item/style/index',
          'element-plus/es/components/config-provider/style/css',
          'element-plus/es/components/config-provider/style/index',
          'element-plus/es/components/dialog/style/css',
          'element-plus/es/components/dialog/style/index',
          'element-plus/es/components/drawer/style/css',
          'element-plus/es/components/drawer/style/index',
          'element-plus/es/components/dropdown/style/css',
          'element-plus/es/components/dropdown/style/index',
          'element-plus/es/components/dropdown-item/style/css',
          'element-plus/es/components/dropdown-item/style/index',
          'element-plus/es/components/dropdown-menu/style/css',
          'element-plus/es/components/dropdown-menu/style/index',
          'element-plus/es/components/empty/style/css',
          'element-plus/es/components/empty/style/index',
          'element-plus/es/components/form/style/css',
          'element-plus/es/components/form/style/index',
          'element-plus/es/components/form-item/style/css',
          'element-plus/es/components/form-item/style/index',
          'element-plus/es/components/icon/style/css',
          'element-plus/es/components/icon/style/index',
          'element-plus/es/components/image/style/css',
          'element-plus/es/components/image/style/index',
          'element-plus/es/components/input/style/css',
          'element-plus/es/components/input/style/index',
          'element-plus/es/components/input-number/style/css',
          'element-plus/es/components/input-number/style/index',
          'element-plus/es/components/link/style/css',
          'element-plus/es/components/link/style/index',
          'element-plus/es/components/menu/style/css',
          'element-plus/es/components/menu/style/index',
          'element-plus/es/components/menu-item/style/css',
          'element-plus/es/components/menu-item/style/index',
          'element-plus/es/components/menu-item-group/style/css',
          'element-plus/es/components/menu-item-group/style/index',
          'element-plus/es/components/sub-menu/style/css',
          'element-plus/es/components/sub-menu/style/index',
          'element-plus/es/components/message-box/style/css',
          'element-plus/es/components/message-box/style/index',
          'element-plus/es/components/notification/style/css',
          'element-plus/es/components/notification/style/index',
          'element-plus/es/components/option/style/css',
          'element-plus/es/components/option/style/index',
          'element-plus/es/components/popconfirm/style/css',
          'element-plus/es/components/popconfirm/style/index',
          'element-plus/es/components/popover/style/css',
          'element-plus/es/components/popover/style/index',
          'element-plus/es/components/progress/style/css',
          'element-plus/es/components/progress/style/index',
          'element-plus/es/components/radio/style/css',
          'element-plus/es/components/radio/style/index',
          'element-plus/es/components/radio-group/style/css',
          'element-plus/es/components/radio-group/style/index',
          'element-plus/es/components/row/style/css',
          'element-plus/es/components/row/style/index',
          'element-plus/es/components/scrollbar/style/css',
          'element-plus/es/components/scrollbar/style/index',
          'element-plus/es/components/select/style/css',
          'element-plus/es/components/select/style/index',
          'element-plus/es/components/slider/style/css',
          'element-plus/es/components/slider/style/index',
          'element-plus/es/components/step/style/css',
          'element-plus/es/components/step/style/index',
          'element-plus/es/components/steps/style/css',
          'element-plus/es/components/steps/style/index',
          'element-plus/es/components/switch/style/css',
          'element-plus/es/components/switch/style/index',
          'element-plus/es/components/tab-pane/style/css',
          'element-plus/es/components/tab-pane/style/index',
          'element-plus/es/components/tabs/style/css',
          'element-plus/es/components/tabs/style/index',
          'element-plus/es/components/table/style/css',
          'element-plus/es/components/table/style/index',
          'element-plus/es/components/table-column/style/css',
          'element-plus/es/components/table-column/style/index',
          'element-plus/es/components/tag/style/css',
          'element-plus/es/components/tag/style/index',
          'element-plus/es/components/tooltip/style/css',
          'element-plus/es/components/tooltip/style/index',
          'element-plus/es/components/tree-select/style/css',
          'element-plus/es/components/tree-select/style/index',
          'element-plus/es/components/tree/style/css',
          'element-plus/es/components/tree/style/index',
          'element-plus/es/components/upload/style/css',
          'element-plus/es/components/upload/style/index',
          'element-plus/es/components/watermark/style/css',
          'element-plus/es/components/watermark/style/index',
          'element-plus/es/components/timeline/style/css',
          'element-plus/es/components/timeline/style/index',
          'element-plus/es/components/timeline-item/style/css',
          'element-plus/es/components/timeline-item/style/index',
          'element-plus/es/components/badge/style/css',
          'element-plus/es/components/badge/style/index',
          'element-plus/es/components/calendar/style/css',
          'element-plus/es/components/calendar/style/index',
          'element-plus/es/components/carousel/style/css',
          'element-plus/es/components/carousel/style/index',
          'element-plus/es/components/carousel-item/style/css',
          'element-plus/es/components/carousel-item/style/index',
          'element-plus/es/components/cascader/style/css',
          'element-plus/es/components/cascader/style/index',
          'element-plus/es/components/cascader-panel/style/css',
          'element-plus/es/components/cascader-panel/style/index',
          'element-plus/es/components/check-tag/style/css',
          'element-plus/es/components/check-tag/style/index',
          'element-plus/es/components/color-picker/style/css',
          'element-plus/es/components/color-picker/style/index',
          'element-plus/es/components/container/style/css',
          'element-plus/es/components/container/style/index',
          'element-plus/es/components/date-picker/style/css',
          'element-plus/es/components/date-picker/style/index',
          'element-plus/es/components/descriptions/style/css',
          'element-plus/es/components/descriptions/style/index',
          'element-plus/es/components/descriptions-item/style/css',
          'element-plus/es/components/descriptions-item/style/index',
          'element-plus/es/components/divider/style/css',
          'element-plus/es/components/divider/style/index',
          'element-plus/es/components/footer/style/css',
          'element-plus/es/components/footer/style/index',
          'element-plus/es/components/header/style/css',
          'element-plus/es/components/header/style/index',
          'element-plus/es/components/image-viewer/style/css',
          'element-plus/es/components/image-viewer/style/index',
          'element-plus/es/components/loading/style/css',
          'element-plus/es/components/loading/style/index',
          'element-plus/es/components/main/style/css',
          'element-plus/es/components/main/style/index',
          'element-plus/es/components/message/style/css',
          'element-plus/es/components/message/style/index',
          'element-plus/es/components/page-header/style/css',
          'element-plus/es/components/page-header/style/index',
          'element-plus/es/components/pagination/style/css',
          'element-plus/es/components/pagination/style/index',
          'element-plus/es/components/rate/style/css',
          'element-plus/es/components/rate/style/index',
          'element-plus/es/components/result/style/css',
          'element-plus/es/components/result/style/index',
          'element-plus/es/components/skeleton/style/css',
          'element-plus/es/components/skeleton/style/index',
          'element-plus/es/components/skeleton-item/style/css',
          'element-plus/es/components/skeleton-item/style/index',
          'element-plus/es/components/space/style/css',
          'element-plus/es/components/space/style/index',
          'element-plus/es/components/time-picker/style/css',
          'element-plus/es/components/time-picker/style/index',
          'element-plus/es/components/time-select/style/css',
          'element-plus/es/components/time-select/style/index',
          'element-plus/es/components/transfer/style/css',
          'element-plus/es/components/transfer/style/index',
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
