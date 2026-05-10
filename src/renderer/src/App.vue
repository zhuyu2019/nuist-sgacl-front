<template>
  <ElConfigProvider
    size="default"
    :locale="locales[language]"
    :z-index="3000"
    :card="{
      shadow: 'never'
    }"
  >
    <RouterView></RouterView>
    <NuistGlobalComponent />
    <NuistResizeOverlay />
  </ElConfigProvider>
</template>

<script setup lang="ts">
import { useUserStore } from './store/modules/user'
import { useWindowSettingsStore } from './store/modules/windowSettings'
import NuistGlobalComponent from './components/core/layouts/nuist-global-component/index.vue'
import NuistResizeOverlay from './components/core/layouts/nuist-resize-overlay/index.vue'
import zh from 'element-plus/es/locale/lang/zh-cn'
import en from 'element-plus/es/locale/lang/en'
import { systemUpgrade } from './utils/sys'
import { toggleTransition } from './utils/ui/animation'
import { checkStorageCompatibility } from './utils/storage'
import { initializeTheme, syncThemeFromStorage } from './hooks/core/useTheme'

const userStore = useUserStore()
const { language } = storeToRefs(userStore)

const windowSettings = useWindowSettingsStore()

const locales = {
  zh: zh,
  en: en
}

onBeforeMount(() => {
  toggleTransition(true)
  initializeTheme()
})

const route = useRoute()
const router = useRouter()

onMounted(() => {
  checkStorageCompatibility()
  toggleTransition(false)
  systemUpgrade()

  window.api?.onNavigateMain((path) => {
    router.push(path).catch(() => {})
  })

  // 跨窗口主题同步：监听 localStorage 变化（PDF 阅读器等子窗口同步主窗口主题）
  window.addEventListener('storage', (e) => {
    if (e.key && (e.key.includes('-setting') || e.key === 'sys-theme')) {
      syncThemeFromStorage()
    }
  })

  // 同步多实例限制设置到主进程（Pinia 持久化后会恢复此值，但主进程每次启动都会重置为 0）
  window.api?.updateMaxInstances('pdfReader', windowSettings.pdfReaderMaxInstances)
  window.api?.updateMaxInstances('noteEditor', windowSettings.noteEditorMaxInstances)

  // 检查是否需要显示登录欢迎通知（仅在非登录页面显示）
  const welcomeData = localStorage.getItem('loginWelcome')
  if (welcomeData && !route.path.startsWith('/auth/')) {
    try {
      const { title, message } = JSON.parse(welcomeData)
      setTimeout(() => {
        ElNotification({
          title,
          type: 'success',
          duration: 2500,
          zIndex: 10000,
          message
        })
      }, 800)
      localStorage.removeItem('loginWelcome')
    } catch (e) {
      console.error('解析欢迎通知数据失败:', e)
    }
  }
})
</script>
