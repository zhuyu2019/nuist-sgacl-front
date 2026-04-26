<template>
  <div class="pdf-reader-page">
    <div class="pdf-reader-header">
      <span class="title" :title="docTitle">{{ docTitle || 'PDF 阅读器' }}</span>
      <div class="header-right">
        <NuistIconButton
          icon="ri-subtract-line"
          class="window-control-btn"
          @click="handleMinimize"
        />
        <NuistIconButton
          :icon="isMaximized ? 'ri:fullscreen-exit-line' : 'ri:fullscreen-fill'"
          class="window-control-btn"
          @click="handleMaximize"
        />
        <NuistIconButton
          icon="ri-close-line"
          class="window-control-btn close-btn"
          @click="handleClose"
        />
      </div>
    </div>
    <div class="pdf-reader-body" v-loading="loading" element-loading-text="正在加载 PDF...">
      <NuistPdfViewer
        v-if="pdfData"
        :src="pdfData"
        height="100%"
        :show-toolbar="true"
        :show-sidebar="false"
        @loaded="handleLoaded"
        @ready="handleReady"
        @error="handleError"
      />
      <div v-else class="pdf-empty">
        <ElEmpty :description="emptyText" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useUserStore } from '@/store/modules/user'
import NuistPdfViewer from '@/components/core/media/nuist-pdf-viewer/index.vue'

defineOptions({ name: 'PdfReader' })

const route = useRoute()
const userStore = useUserStore()

const relativeUrl = computed(() => {
  const url = route.query.url as string
  return url ? decodeURIComponent(url) : ''
})

const pdfData = ref<ArrayBuffer | null>(null)
const docTitle = ref('')
const loading = ref(true)
const emptyText = ref('无法加载 PDF')
const isMaximized = ref(false)

const loadPdf = async () => {
  if (!relativeUrl.value) {
    emptyText.value = '缺少 PDF 地址'
    loading.value = false
    return
  }

  try {
    const baseUrl = import.meta.env.VITE_API_PROXY_URL || window.location.origin
    const fullUrl = relativeUrl.value.startsWith('http')
      ? relativeUrl.value
      : baseUrl + relativeUrl.value

    const res = await fetch(fullUrl, {
      headers: {
        Authorization: userStore.accessToken
      }
    })

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }

    pdfData.value = await res.arrayBuffer()
  } catch (error: any) {
    console.error('PDF 加载失败:', error)
    emptyText.value = `PDF 加载失败: ${error.message || '未知错误'}`
    ElMessage.error('PDF 加载失败')
    loading.value = false
  }
}

const handleLoaded = (info: { totalPages: number; title?: string; author?: string }) => {
  docTitle.value = info.title || docTitle.value
}

const handleReady = () => {
  loading.value = false
}

const handleError = (err: Error) => {
  console.error('PDF 渲染失败:', err)
  ElMessage.error('PDF 渲染失败')
  loading.value = false
}

const handleMinimize = () => {
  window.api?.minimizeWindow()
}

const handleMaximize = () => {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}

const handleClose = () => {
  window.api?.closeWindow()
}

onMounted(() => {
  loadPdf()
})
</script>

<style lang="scss" scoped>
.pdf-reader-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #e8eaed;
}

.pdf-reader-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 52px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  -webkit-app-region: drag;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.title {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  max-width: 500px;
  font-size: 15px;
  font-weight: 500;
  color: #303133;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
}

.header-right {
  display: flex;
  align-items: center;
  -webkit-app-region: no-drag;
}

.pdf-reader-body {
  flex: 1;
  overflow: hidden;
}

.pdf-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  background: #e8eaed;
}

.window-control-btn {
  width: 46px;
  height: 52px;
  border-radius: 0;
  transition: background-color 0.15s ease;

  &:hover {
    background-color: #f0f0f0;
  }
}

.close-btn {
  &:hover {
    background-color: var(--el-color-danger);

    :deep(.nuist-svg-icon) {
      color: #fff;
    }
  }
}
</style>
