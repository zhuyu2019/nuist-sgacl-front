<template>
  <div ref="containerRef" class="nuist-ai-assistant" @mousedown.stop>
    <div
      class="resize-handle"
      :class="{ hovering: isHovering }"
      @mouseenter="isHovering = true"
      @mouseleave="isHovering = false"
      @mousedown="startResize"
    />

    <Teleport to="body">
      <div v-if="isDragging" class="resize-overlay" />
      <div v-if="isDragging" ref="ghostRef" class="resize-ghost-area" />
    </Teleport>

    <AssistantHeader
      :conversations="conversations"
      :current-conv-id="currentConvId"
      :selected-text="selectedText"
      @update:current-conv-id="handleSelectConversation"
      @delete-conversation="handleDeleteConversation"
      @rename-conversation="handleRenameConversation"
      @new-conversation="handleNewConversation"
      @settings="handleOpenSettings"
      @close="$emit('close')"
    />

    <AiMessageList
      :messages="messages"
      :streaming-id="streamingId"
      :streaming-chunk-count="streamingChunkCount"
      :is-waiting="isWaiting"
      :conversation-title="conversationTitle"
      :context-type="props.contextType"
      compact
      custom-id="assistant"
      @regenerate="handleRegenerate"
      @delete="handleDeleteMessage"
    >
      <template #actions="{ message: msg }">
        <AiActionButton
          icon="ri:file-copy-line"
          :size="24"
          :icon-size="12"
          :bordered="false"
          shape="rounded"
          :radius="4"
          @click="handleCopyMessage(msg)"
        />
        <AiActionButton
          v-if="msg.role === 'assistant'"
          icon="ri:refresh-line"
          :size="24"
          :icon-size="12"
          :bordered="false"
          shape="rounded"
          :radius="4"
          @click="handleRegenerate(msg)"
        />
        <AiActionButton
          v-if="msg.role === 'assistant'"
          icon="ri:file-download-line"
          :size="24"
          :icon-size="12"
          :bordered="false"
          shape="rounded"
          :radius="4"
          @click="handleExportMessage(msg)"
        />
        <AiActionButton
          icon="ri:delete-bin-line"
          type="danger"
          :size="24"
          :icon-size="12"
          :bordered="false"
          shape="rounded"
          :radius="4"
          @click="handleDeleteMessage(msg)"
        />
      </template>
    </AiMessageList>

    <NuistExportProgress
      v-model="exportVisible"
      :progress="exportProgress"
      :message="exportMessage"
      :error="exportError"
    />

    <AiInput
      ref="inputRef"
      :disabled="isGenerating"
      :show-stop="isGenerating"
      compact
      @send="handleSend"
      @stop="stopGeneration"
    >
      <template #prepend>
        <QuickActions :actions="quickActions" @action="handleQuickAction" />
      </template>
      <template #append>
        <AiActionButton
          icon="ri:brain-line"
          :text="deepThinking ? '深度思考中' : '深度思考'"
          type="primary"
          :size="28"
          :icon-size="14"
          shape="rounded"
          :radius="10"
          :active="deepThinking"
          @click="deepThinking = !deepThinking"
        />
      </template>
    </AiInput>
    <AiSettingsDialog v-model:visible="showSettingsDialog" :context-type="props.contextType" />
  </div>
</template>

<script setup lang="ts">
import { setCustomComponents, MarkdownCodeBlockNode } from 'markstream-vue'
import AssistantHeader from './modules/assistant-header.vue'
import QuickActions from './modules/quick-actions.vue'
import AiMessageList from '@/components/core/ai/shared/ai-message-list.vue'
import AiInput from '@/components/core/ai/shared/ai-input.vue'
import AiSettingsDialog from '@/components/core/ai/shared/ai-settings-dialog.vue'
import AiActionButton from '@/components/core/ai/ai-action-button.vue'
import NuistExportProgress from '@/components/core/progress/nuist-export-progress/index.vue'
import CitationRef from '@/components/core/ai/shared/citation-ref.vue'
import { useTaskStore } from '@/store/modules/task'
import { fetchTaskStatus } from '@/api/knowledge'
import request from '@/utils/http'
import { useAssistant } from './hooks/useAssistant'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import mittBus from '@/utils/sys/mittBus'
import './styles/index.scss'

setCustomComponents('assistant', {
  code_block: MarkdownCodeBlockNode,
  'citation-ref': CitationRef
})

defineOptions({ name: 'NuistAiAssistant' })

const props = withDefaults(
  defineProps<{
    contextType: 'global' | 'pdf' | 'markdown'
    contextId?: string
    contextTitle?: string
    selectedText?: string
    quickActions?: { key: string; label: string; icon: string }[]
    defaultWidth?: number
    initialConvId?: string
  }>(),
  {
    contextType: 'global',
    defaultWidth: 320,
    initialConvId: ''
  }
)

const emit = defineEmits<{
  close: []
  'insert-text': [text: string]
  resize: [delta: number]
}>()

const inputRef = ref()
const containerRef = ref<HTMLElement | null>(null)
const ghostRef = ref<HTMLElement | null>(null)

const isDragging = ref(false)
const isHovering = ref(false)
const showSettingsDialog = ref(false)
const deepThinking = ref(useAiSettingsStore().getContextSettings(props.contextType).defaultThinking)
watch(
  () => useAiSettingsStore().getContextSettings(props.contextType).defaultThinking,
  (val) => {
    deepThinking.value = val
  }
)
let rafId: number | null = null

const conversationTitle = computed(() => {
  const conv = conversations.value.find((c) => c.id === currentConvId.value)
  return conv?.title || ''
})

const startResize = (e: MouseEvent) => {
  e.preventDefault()
  e.stopPropagation()
  isDragging.value = true

  const startX = e.clientX
  const containerRect = containerRef.value?.getBoundingClientRect()

  if (!containerRect) return

  nextTick(() => {
    if (ghostRef.value) {
      ghostRef.value.style.top = containerRect.top + 'px'
      ghostRef.value.style.height = containerRect.height + 'px'
      ghostRef.value.style.left = containerRect.left + 'px'
      ghostRef.value.style.width = containerRect.width + 'px'
    }
  })

  const onResize = (e: MouseEvent) => {
    if (rafId) cancelAnimationFrame(rafId)

    rafId = requestAnimationFrame(() => {
      if (!ghostRef.value || !containerRect) return

      const deltaX = startX - e.clientX
      const windowWidth = window.innerWidth
      const maxWidth = windowWidth * 0.5
      const minWidth = windowWidth * 0.2
      const newWidth = Math.min(maxWidth, Math.max(minWidth, containerRect.width + deltaX))

      ghostRef.value.style.width = newWidth + 'px'
      ghostRef.value.style.left = containerRect.right - newWidth + 'px'
    })
  }

  const stopResize = (e: MouseEvent) => {
    if (rafId) cancelAnimationFrame(rafId)

    if (containerRect) {
      const deltaX = startX - e.clientX
      const windowWidth = window.innerWidth
      const deltaPercent = (deltaX / windowWidth) * 100
      emit('resize', deltaPercent)
    }

    isDragging.value = false
    document.removeEventListener('mousemove', onResize)
    document.removeEventListener('mouseup', stopResize)
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }

  document.addEventListener('mousemove', onResize)
  document.addEventListener('mouseup', stopResize)
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
}

const {
  conversations,
  currentConvId,
  messages,
  streamingId,
  streamingChunkCount,
  isGenerating,
  isWaiting,
  loadConversations,
  selectConversation,
  createConversation,
  sendMessage,
  stopGeneration,
  regenerateMessage,
  deleteMessage,
  deleteConversation,
  renameConversation
} = useAssistant(props.contextType, props.contextId, props.initialConvId)

const ACTION_PROMPTS: Record<string, string> = {
  explain: '请解释以下内容：\n\n',
  translate: '请翻译为中文：\n\n',
  summarize: '请总结以下内容：\n\n',
  keywords: '请提取以下内容的关键词：\n\n'
}

const handleQuickAction = (key: string) => {
  const prompt = ACTION_PROMPTS[key] || ''
  if (props.selectedText) {
    sendMessage(prompt + props.selectedText, props.selectedText, key)
  } else {
    inputRef.value?.setText(prompt)
  }
}

const handleSend = async (text: string) => {
  await sendMessage(text, props.selectedText, undefined, undefined, deepThinking.value)
}

const handleRegenerate = async (msg: any) => {
  await regenerateMessage(msg)
}

const handleDeleteMessage = async (msg: any) => {
  await deleteMessage(msg)
}

const handleCopyMessage = async (msg: any) => {
  try {
    await navigator.clipboard.writeText(msg.content || '')
    ElMessage.success('已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error('复制失败')
  }
}

const taskStore = useTaskStore()
const exportVisible = ref(false)
const exportProgress = ref(0)
const exportMessage = ref('')
const exportError = ref(false)

function startExport(taskId: string) {
  exportVisible.value = true
  exportProgress.value = 0
  exportMessage.value = '正在请求…'
  exportError.value = false
  taskStore.subscribe(taskId)
  const stopWatch = watch(
    () => taskStore.getTask(taskId),
    (p) => {
      if (!p) return
      exportProgress.value = p.progress ?? 0
      exportMessage.value = p.message ?? ''
      if (p.state === 'SUCCESS') {
        exportProgress.value = 100
        exportMessage.value = '导出完成'
        stopWatch()
        fetchTaskStatus(taskId).then((d: any) => {
          if (d?.download_token) {
            const base = import.meta.env.VITE_API_PROXY_URL || window.location.origin
            window.api?.openDownloadWindow(
              `${base}/api/ai/download/${d.download_token}`,
              d.filename || 'ai-message.md'
            )
          }
        })
      } else if (p.state === 'FAILURE') {
        exportMessage.value = p.message || '导出失败'
        exportError.value = true
        stopWatch()
      }
    },
    { immediate: true }
  )
}

const handleExportMessage = async (msg: any) => {
  if (!msg.content) return
  try {
    const title = msg.content
      .slice(0, 50)
      .replace(/[\n\r]/g, ' ')
      .trim()
    const { taskId } = await request.post<{ taskId: string }>({
      url: '/api/ai/export',
      params: { content: msg.content, title }
    })
    startExport(taskId!)
  } catch (error) {
    console.error('导出失败:', error)
    ElMessage.error('导出失败')
  }
}

const handleSelectConversation = async (convId: string) => {
  await selectConversation(convId)
}

const handleDeleteConversation = async (convId: string) => {
  await deleteConversation(convId)
}

const handleRenameConversation = async (convId: string, title: string) => {
  await renameConversation(convId, title)
}

const handleNewConversation = async () => {
  await createConversation()
}

const handleOpenSettings = () => {
  showSettingsDialog.value = true
}

onMounted(() => {
  loadConversations()
  mittBus.on('pdf-ai-action', handlePdfAiAction)
})

onUnmounted(() => {
  mittBus.off('pdf-ai-action', handlePdfAiAction)
})

const handlePdfAiAction = async (payload: { action: string; text: string } | undefined) => {
  if (!payload) return
  if (!currentConvId.value && conversations.value.length > 0) {
    await selectConversation(conversations.value[0].id)
  }
  const prompt = ACTION_PROMPTS[payload.action]
  if (prompt) {
    await sendMessage(prompt + payload.text, payload.text, payload.action)
  }
}
</script>
