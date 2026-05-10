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

  window.addEventListener('storage', (e) => {
    if (e.key && (e.key.includes('-setting') || e.key === 'sys-theme')) {
      syncThemeFromStorage()
    }
  })

  window.api?.updateMaxInstances('pdfReader', windowSettings.pdfReaderMaxInstances)
  window.api?.updateMaxInstances('noteEditor', windowSettings.noteEditorMaxInstances)

  window.addEventListener('offline', () => {
    ElMessage.warning('网络连接已断开')
  })
  window.addEventListener('online', () => {
    ElMessage.success('网络连接已恢复')
  })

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
