<template>
  <div ref="containerRef" class="nuist-ai-assistant" :style="{ width: panelWidth + 'px' }">
    <div
      class="resize-handle"
      :class="{ hovering: isHovering }"
      @mouseenter="isHovering = true"
      @mouseleave="isHovering = false"
      @mousedown="startResize"
    />

    <Teleport to="body">
      <div
        v-if="isDragging"
        class="resize-ghost-area"
        :style="{
          left: ghostLeft + 'px',
          top: ghostTop + 'px',
          width: ghostWidth + 'px',
          height: ghostHeight + 'px'
        }"
      />
    </Teleport>
    
    <AssistantHeader
      :conversations="conversations"
      :current-conv-id="currentConvId"
      :selected-text="selectedText"
      @select-conversation="handleSelectConversation"
      @new-conversation="handleNewConversation"
      @close="$emit('close')"
    />

    <QuickActions
      :actions="quickActions"
      @action="handleQuickAction"
    />

    <AssistantMessages
      :messages="messages"
      :streaming-content="streamingContent"
      @regenerate="handleRegenerate"
      @delete="handleDeleteMessage"
    />

    <AssistantInput
      ref="inputRef"
      :disabled="isGenerating"
      :show-stop="isGenerating"
      @send="handleSend"
      @stop="stopGeneration"
    />
  </div>
</template>

<script setup lang="ts">
import AssistantHeader from './modules/assistant-header.vue'
import QuickActions from './modules/quick-actions.vue'
import AssistantMessages from './modules/assistant-messages.vue'
import AssistantInput from './modules/assistant-input.vue'
import { useAssistant } from './hooks/useAssistant'
import './styles/index.scss'

defineOptions({ name: 'NuistAiAssistant' })

const props = withDefaults(defineProps<{
  contextType: 'global' | 'pdf' | 'markdown'
  contextId?: string
  contextTitle?: string
  selectedText?: string
  quickActions?: { key: string; label: string; icon: string }[]
  defaultWidth?: number
}>(), {
  contextType: 'global',
  defaultWidth: 320
})

const emit = defineEmits<{
  close: []
  'insert-text': [text: string]
}>()

const inputRef = ref()
const containerRef = ref<HTMLElement | null>(null)

const panelWidth = ref(props.defaultWidth)
const ghostLeft = ref(0)
const ghostTop = ref(0)
const ghostWidth = ref(0)
const ghostHeight = ref(0)
const isDragging = ref(false)
const isHovering = ref(false)

const MIN_WIDTH = 280
const MAX_WIDTH = 600

const startResize = (e: MouseEvent) => {
  e.preventDefault()
  isDragging.value = true
  
  const startX = e.clientX
  const startWidth = panelWidth.value
  const rect = containerRef.value?.getBoundingClientRect()
  
  if (rect) {
    ghostLeft.value = rect.left
    ghostTop.value = rect.top
    ghostWidth.value = startWidth
    ghostHeight.value = rect.height
  }

  let lastClientX = startX

  const onResize = (e: MouseEvent) => {
    lastClientX = e.clientX
    const delta = startX - lastClientX
    const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + delta))
    ghostWidth.value = newWidth
    ghostLeft.value = (rect?.right || 0) - newWidth
  }

  const stopResize = () => {
    const delta = startX - lastClientX
    panelWidth.value = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + delta))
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
  streamingContent,
  isGenerating,
  loadConversations,
  selectConversation,
  createConversation,
  sendMessage,
  stopGeneration,
  regenerateMessage,
  deleteMessage
} = useAssistant(props.contextType, props.contextId)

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
  await sendMessage(text, props.selectedText)
}

const handleRegenerate = async (msg: any) => {
  await regenerateMessage(msg)
}

const handleDeleteMessage = async (msg: any) => {
  await deleteMessage(msg)
}

const handleSelectConversation = async (convId: string) => {
  await selectConversation(convId)
}

const handleNewConversation = async () => {
  await createConversation()
}

onMounted(() => {
  loadConversations()
})
</script>
