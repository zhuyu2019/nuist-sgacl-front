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

const syncWindowSize = () => {
  document.documentElement.style.setProperty('--nuist-window-width', `${window.innerWidth}px`)
  document.documentElement.style.setProperty('--nuist-window-height', `${window.innerHeight}px`)
}

const scheduleLayoutSync = () => {
  syncWindowSize()
  requestAnimationFrame(syncWindowSize)
  setTimeout(syncWindowSize, 80)
  setTimeout(syncWindowSize, 300)
}

onMounted(() => {
  checkStorageCompatibility()
  toggleTransition(false)
  systemUpgrade()
  scheduleLayoutSync()
  window.addEventListener('resize', scheduleLayoutSync)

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

  // 等 router 初始导航完成后，再判断是否启动 OpenCode
  // 仅在主窗口（非独立窗口）中启动
  router.isReady().then(() => {
    const path = route.path
    const isMainWindow =
      !path.startsWith('/auth/') &&
      !path.startsWith('/pdf-reader') &&
      !path.startsWith('/note-editor') &&
      !path.startsWith('/download') &&
      !path.startsWith('/ai-assistant') &&
      !path.startsWith('/project-chat') &&
      !path.startsWith('/latex-editor')
    if (isMainWindow) {
      startOpenCodeService()
    }
  })
})

watch(
  () => route.fullPath,
  () => {
    nextTick(scheduleLayoutSync)
  },
  { flush: 'post' }
)

onUnmounted(() => {
  window.removeEventListener('resize', scheduleLayoutSync)
})

async function startOpenCodeService() {
  try {
    // 先检查是否已在运行
    const status = await window.api?.opencodeStatus()
    if (status?.status === 'running') {
      ElNotification({
        title: 'OpenCode 服务',
        message: '已在运行',
        type: 'success',
        duration: 2500,
        zIndex: 10000
      })
      return
    }
    
    // 未运行则启动
    const result = await window.api?.opencodeStartService?.()
    if (result?.success === false) {
      ElNotification({
        title: 'OpenCode 服务',
        message: result.error || '启动失败，可前往控制台手动启动',
        type: 'error',
        duration: 4000,
        zIndex: 10000
      })
    } else {
      ElNotification({
        title: 'OpenCode 服务',
        message: '已启动',
        type: 'success',
        duration: 2500,
        zIndex: 10000
      })
    }
  } catch (err: any) {
    ElNotification({
      title: 'OpenCode 服务',
      message: err?.message || '启动异常',
      type: 'error',
      duration: 4000,
      zIndex: 10000
    })
  }
}
</script>
