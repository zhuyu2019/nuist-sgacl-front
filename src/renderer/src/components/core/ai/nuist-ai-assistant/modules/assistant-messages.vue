<template>
  <ElScrollbar ref="scrollbarRef" class="assistant-messages markstream-vue">
    <div class="messages-inner">
      <template v-if="messages.length === 0">
        <div class="empty-state">
          <NuistSvgIcon icon="ri:robot-line" :size="40" />
          <p>有什么我可以帮你的？</p>
        </div>
      </template>

      <template v-else>
        <div
          v-for="msg in messages"
          :key="msg.id"
          :class="['message-item', msg.role]"
        >
          <ElAvatar :size="28" :src="msg.role === 'assistant' ? aiAvatar : userAvatar" />
          <div class="message-content">
            <div class="message-header">
              <slot name="header" :message="msg">
                <span class="sender">{{ msg.role === 'assistant' ? 'AI 助手' : '我' }}</span>
                <span class="time">{{ formatTime(msg.createdAt) }}</span>
              </slot>
            </div>
            <div v-if="msg.role === 'assistant'" class="message-text">
              <template v-if="msg.id === streamingId && !msg.content">
                <div class="message-text-inner">
                  <ElIcon class="cursor-icon" :size="14"><Loading /></ElIcon>
                  <span>正在等待 AI 响应...</span>
                </div>
              </template>
              <template v-else>
                <MarkdownRender :content="msg.content || ''" :custom-id="chatCustomId" />
                <ElIcon v-if="msg.id === streamingId" class="cursor-icon" :size="14"><Loading /></ElIcon>
              </template>
            </div>
            <div v-else class="message-text">{{ msg.content }}</div>
            <div class="message-actions">
              <slot name="actions" :message="msg">
                <AiActionButton
                  icon="ri:file-copy-line"
                  :size="24"
                  :icon-size="12"
                  :bordered="false"
                  shape="rounded"
                  :radius="4"
                  @click="handleCopy(msg.content || '')"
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
                  icon="ri:delete-bin-line"
                  type="danger"
                  :size="24"
                  :icon-size="12"
                  :bordered="false"
                  shape="rounded"
                  :radius="4"
                  @click="handleDelete(msg)"
                />
              </slot>
            </div>
          </div>
        </div>
      </template>
    </div>
  </ElScrollbar>
</template>

<script setup lang="ts">
import { Loading } from '@element-plus/icons-vue'
import MarkdownRender, { setCustomComponents, MarkdownCodeBlockNode } from 'markstream-vue'
import 'markstream-vue/index.css'
import aiAvatar from '@/assets/images/avatar/avatar10.webp'
import userAvatar from '@/assets/images/avatar/avatar5.webp'
import AiActionButton from '@/components/core/ai/ai-action-button.vue'

setCustomComponents('assistant', {
  code_block: MarkdownCodeBlockNode
})

defineOptions({ name: 'AssistantMessages' })

interface MessageItem {
  id: string
  role: 'user' | 'assistant'
  content?: string
  createdAt?: string
}

const props = defineProps<{
  messages: MessageItem[]
  streamingId?: string
  streamingChunkCount?: number
  isWaiting?: boolean
}>()

const emit = defineEmits<{
  regenerate: [message: MessageItem]
  delete: [message: MessageItem]
}>()

const chatCustomId = 'assistant'
const scrollbarRef = ref<any>(null)

const formatTime = (time?: string): string => {
  if (!time) return ''
  const date = new Date(time)
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const timeStr = `${hours}:${minutes}`
  
  if (isToday) {
    return timeStr
  }
  
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${month}/${day} ${timeStr}`
}

const scrollToBottom = (force = false) => {
  nextTick(() => {
    const wrap = scrollbarRef.value?.$refs?.wrapRef as HTMLElement | undefined
    if (!wrap) return
    if (!force && wrap.scrollTop + wrap.clientHeight < wrap.scrollHeight - 50) return
    setTimeout(() => { wrap.scrollTop = wrap.scrollHeight }, 100)
  })
}

watch(() => props.messages.length, () => scrollToBottom(true), { flush: 'post' })

watch(() => props.streamingChunkCount, () => scrollToBottom(false), { flush: 'post' })

const handleCopy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error('复制失败')
  }
}

const handleRegenerate = (msg: MessageItem) => {
  emit('regenerate', msg)
}

const handleDelete = (msg: MessageItem) => {
  emit('delete', msg)
}
</script>

<style scoped lang="scss">
.assistant-messages {
  flex: 1;
  height: 100%;
  overflow: hidden;

  :deep(.el-scrollbar__wrap) {
    height: 100% !important;
  }

  :deep(.el-scrollbar__view) {
    height: 100%;
  }

  .messages-inner {
    min-height: 100%;
    padding: 12px;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 1;
    gap: 12px;
    color: var(--el-text-color-placeholder);

    p {
      font-size: 13px;
    }
  }

  .message-item {
    display: flex;
    gap: 8px;
    margin-bottom: 16px;

    &.user {
      flex-direction: row-reverse;

      .message-header {
        flex-direction: row-reverse;
      }

      .message-actions {
        justify-content: flex-end;
      }
    }

    .message-content {
      max-width: 85%;

      .message-header {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-bottom: 4px;

        .sender {
          font-size: 11px;
          font-weight: 500;
          color: var(--el-text-color-secondary);
        }

        .time {
          font-size: 10px;
          color: var(--el-text-color-placeholder);
        }
      }

      .message-text {
        padding: 8px 12px;
        border-radius: 8px;
        font-size: 13px;
        line-height: 1.5;
        word-break: break-word;
        background: var(--el-fill-color-light);
        color: var(--el-text-color-primary);

        :deep(p) {
          margin: 5px 0;
        }

        :deep(pre) {
          margin: 8px 0;
          padding: 12px;
          background: #f6f8fa;
          border-radius: 6px;
        }

        :deep(code) {
          padding: 2px 5px;
          font-size: 12px;
          background: var(--el-fill-color);
          border-radius: 4px;
          font-family: 'JetBrains Mono', 'Fira Code', 'Consolas', monospace;
        }

        :deep(.code-block-header) {
          background: #f0f0f0;
          border-bottom-color: #e1e4e8;
          color: #666;
        }

        :deep(.lang-label) {
          color: #666;
        }
      }

      &.streaming {
        border-bottom-right-radius: 0;
      }

      .message-actions {
        display: flex;
        gap: 6px;
        margin-top: 6px;
      }
    }
  }

  .cursor-icon {
    display: inline-block;
    margin-left: 2px;
    animation: blink 1s step-end infinite;
    vertical-align: middle;
  }
}

:global(.dark .assistant-messages) {
  .message-text {
    :deep(pre) {
      background: #161618;
    }

    :deep(.shiki) {
      background-color: #161618 !important;
    }

    :deep(.code-block-header) {
      background: #2d2d2d;
      border-bottom-color: #3d3d3d;
      color: #8b949e;
    }

    :deep(.lang-label) {
      color: #8b949e;
    }
  }
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}
</style>

<style lang="scss">
.assistant-messages.markstream-vue .shiki {
  background: transparent !important;
  margin: 0 !important;
  padding: 0 !important;
}

.assistant-messages.markstream-vue .shiki .line {
  background: transparent !important;
  min-height: auto !important;
  margin: 0 !important;
  padding: 0 !important;
}

.assistant-messages .el-scrollbar__view .shiki {
  background: transparent !important;
  margin: 0 !important;
  padding: 0 !important;
}

.assistant-messages .el-scrollbar__view .shiki .line {
  background: transparent !important;
  min-height: auto !important;
  margin: 0 !important;
  padding: 0 !important;
}

.dark .assistant-messages pre.shiki,
.dark .assistant-messages .shiki {
  background-color: #161618 !important;
  margin: 0 !important;
}

.dark .assistant-messages .code-block-header {
  background: #2d2d2d !important;
  border-bottom-color: #3d3d3d !important;
  color: #8b949e !important;
}

.dark .assistant-messages .lang-label {
  color: #8b949e !important;
}
</style>
