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
  </ElConfigProvider>
</template>

<script setup lang="ts">
import { useUserStore } from './store/modules/user'
import zh from 'element-plus/es/locale/lang/zh-cn'
import en from 'element-plus/es/locale/lang/en'
import { systemUpgrade } from './utils/sys'
import { toggleTransition } from './utils/ui/animation'
import { checkStorageCompatibility } from './utils/storage'
import { initializeTheme } from './hooks/core/useTheme'

const userStore = useUserStore()
const { language } = storeToRefs(userStore)

const locales = {
  zh: zh,
  en: en
}

onBeforeMount(() => {
  toggleTransition(true)
  initializeTheme()
})

const route = useRoute()

onMounted(() => {
  checkStorageCompatibility()
  toggleTransition(false)
  systemUpgrade()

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
