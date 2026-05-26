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

// Element Plus 组件样式列表
const elComponentStyles = [
  'affix',
  'alert',
  'aside',
  'autocomplete',
  'avatar',
  'backtop',
  'badge',
  'breadcrumb',
  'breadcrumb-item',
  'button',
  'button-group',
  'calendar',
  'card',
  'carousel',
  'carousel-item',
  'cascader',
  'cascader-panel',
  'check-tag',
  'checkbox',
  'checkbox-button',
  'checkbox-group',
  'col',
  'collapse',
  'collapse-item',
  'color-picker',
  'config-provider',
  'container',
  'countdown',
  'date-picker',
  'descriptions',
  'descriptions-item',
  'dialog',
  'divider',
  'drawer',
  'dropdown',
  'dropdown-item',
  'dropdown-menu',
  'empty',
  'footer',
  'form',
  'form-item',
  'header',
  'icon',
  'image',
  'image-viewer',
  'infinite-scroll',
  'input',
  'input-number',
  'input-tag',
  'link',
  'loading',
  'main',
  'menu',
  'menu-item',
  'menu-item-group',
  'message',
  'message-box',
  'notification',
  'option',
  'option-group',
  'overlay',
  'page-header',
  'pagination',
  'popconfirm',
  'popover',
  'progress',
  'radio',
  'radio-button',
  'radio-group',
  'rate',
  'result',
  'row',
  'scrollbar',
  'segmented',
  'select',
  'select-v2',
  'skeleton',
  'skeleton-item',
  'slider',
  'space',
  'statistic',
  'step',
  'steps',
  'sub-menu',
  'switch',
  'tab-pane',
  'table',
  'table-column',
  'table-v2',
  'tabs',
  'tag',
  'text',
  'time-picker',
  'time-select',
  'timeline',
  'timeline-item',
  'tooltip',
  'tour',
  'tour-step',
  'transfer',
  'tree',
  'tree-select',
  'tree-v2',
  'upload',
  'watermark'
]

// 生成 Element Plus 样式依赖
const elStyleDeps = elComponentStyles.flatMap((name) => [
  `element-plus/es/components/${name}/style/css`,
  `element-plus/es/components/${name}/style/index`
])

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  const { VITE_API_PROXY_URL } = env

  return {
    main: {
      build: {
        rollupOptions: {
          input: {
            index: resolve(__dirname, 'src/main/index.ts'),
            'terminal-server': resolve(__dirname, 'src/main/terminal-server/index.ts')
          }
        }
      }
    },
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
          },
          '/files': {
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
          ...elStyleDeps,
          'echarts',
          'echarts/core',
          'echarts/charts',
          'echarts/components',
          'echarts/renderers',
          'xlsx',
          'xgplayer',
          'crypto-js',
          'file-saver',
          'vue-img-cutter',
          'monaco-editor'
        ],
        exclude: ['pdfjs-dist']
      },
      build: {
        rollupOptions: {
          output: {
            manualChunks: {
              monaco: ['monaco-editor']
            }
          }
        }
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
