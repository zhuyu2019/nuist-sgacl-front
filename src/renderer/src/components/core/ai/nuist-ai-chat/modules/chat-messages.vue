<template>
  <ElScrollbar ref="scrollbarRef" class="chat-messages markstream-vue">
    <div v-if="loading" class="messages-loading">
      <div class="loading-skeleton">
        <div class="skeleton-avatar" />
        <div class="skeleton-content">
          <div class="skeleton-header" />
          <div class="skeleton-bubble" />
          <div class="skeleton-bubble short" />
        </div>
      </div>
      <div class="loading-skeleton user">
        <div class="skeleton-avatar" />
        <div class="skeleton-content">
          <div class="skeleton-header" />
          <div class="skeleton-bubble" />
        </div>
      </div>
    </div>
    <TransitionGroup
      v-else
      name="message"
      tag="div"
      class="messages-inner"
    >
      <div
        v-for="msg in messages"
        :key="msg.id"
        :class="['message-item', msg.role]"
      >
        <ElAvatar :size="36" :src="msg.role === 'assistant' ? aiAvatar : userAvatar" />
        <div class="message-content">
          <div class="message-header">
            <slot name="header" :message="msg">
              <span class="sender">{{ msg.role === 'assistant' ? 'AI 助手' : '我' }}</span>
              <span class="time">{{ formatTime(msg.createdAt) }}</span>
            </slot>
          </div>
          <div class="message-bubble">
            <div v-if="msg.role === 'assistant'" class="message-markdown">
              <MarkdownRender :content="msg.content || ''" :custom-id="chatCustomId" />
            </div>
            <div v-else class="message-text">{{ msg.content }}</div>
          </div>
          <div class="message-actions">
            <slot name="actions" :message="msg">
              <AiActionButton
                icon="ri:file-copy-line"
                :bordered="false"
                shape="rounded"
                :radius="6"
                @click="handleCopy(msg.content || '')"
              />
              <AiActionButton
                v-if="msg.role === 'assistant'"
                icon="ri:refresh-line"
                :bordered="false"
                shape="rounded"
                :radius="6"
                @click="handleRegenerate(msg)"
              />
              <AiActionButton
                icon="ri:delete-bin-line"
                type="danger"
                :bordered="false"
                shape="rounded"
                :radius="6"
                @click="handleDelete(msg)"
              />
            </slot>
          </div>
        </div>
      </div>

      <div v-if="isGenerating && !streamingContent" key="generating" class="message-item assistant">
        <ElAvatar :size="36" :src="aiAvatar" />
        <div class="message-content">
          <div class="message-header">
            <span class="sender">AI 助手</span>
          </div>
          <div class="message-bubble">
            <div class="message-text loading-text">
              <ElIcon class="loading-icon" :size="16"><Loading /></ElIcon>
              <span>正在等待 AI 响应...</span>
            </div>
          </div>
        </div>
      </div>

      <div v-if="streamingContent" key="streaming" class="message-item assistant">
        <ElAvatar :size="36" :src="aiAvatar" />
        <div class="message-content">
          <div class="message-header">
            <span class="sender">AI 助手</span>
          </div>
          <div class="message-bubble">
            <div class="message-markdown">
              <MarkdownRender :content="streamingContent" :custom-id="chatCustomId" />
            </div>
            <ElIcon class="cursor-icon" :size="16"><Loading /></ElIcon>
          </div>
        </div>
      </div>
    </TransitionGroup>
  </ElScrollbar>
</template>

<script setup lang="ts">
import { Loading } from '@element-plus/icons-vue'
import MarkdownRender, { setCustomComponents, MarkdownCodeBlockNode } from 'markstream-vue'
import 'markstream-vue/index.css'
import aiAvatar from '@/assets/images/avatar/avatar10.webp'
import defaultUserAvatar from '@/assets/images/avatar/avatar5.webp'
import AiActionButton from '@/components/core/ai/ai-action-button.vue'
import { useUserStore } from '@/store/modules/user'

setCustomComponents('chat', {
  code_block: MarkdownCodeBlockNode
})

defineOptions({ name: 'ChatMessages' })

interface MessageItem {
  id: string
  role: 'user' | 'assistant'
  content?: string
  createdAt?: string
}

const props = defineProps<{
  messages: MessageItem[]
  streamingContent?: string
  isGenerating?: boolean
  loading?: boolean
}>()

const emit = defineEmits<{
  regenerate: [message: MessageItem]
  delete: [message: MessageItem]
}>()

const userStore = useUserStore()
const chatCustomId = 'chat'
const scrollbarRef = ref<any>(null)

const userAvatar = computed(() => userStore.info?.avatar || defaultUserAvatar)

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

const scrollToBottom = () => {
  nextTick(() => {
    setTimeout(() => {
      const wrap = scrollbarRef.value?.$refs?.wrapRef as HTMLElement | undefined
      if (wrap) {
        wrap.scrollTop = wrap.scrollHeight
      }
    }, 100)
  })
}

watch(
  () => props.messages.length + (props.streamingContent?.length || 0) + (props.isGenerating ? 1 : 0),
  () => {
    scrollToBottom()
  },
  { flush: 'post' }
)

watch(
  () => props.loading,
  (loading) => {
    if (!loading && props.messages.length > 0) {
      scrollToBottom()
    }
  }
)
</script>

<style scoped lang="scss">
.chat-messages {
  flex: 1;

  .messages-loading {
    padding: 24px 20px;
    animation: fadeIn 0.3s ease;

    .loading-skeleton {
      display: flex;
      gap: 12px;
      margin-bottom: 24px;
      animation: slideIn 0.4s ease backwards;

      &:nth-child(1) { animation-delay: 0s; }
      &:nth-child(2) { animation-delay: 0.1s; }

      &.user {
        flex-direction: row-reverse;

        .skeleton-content {
          align-items: flex-end;
        }
      }

      .skeleton-avatar {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: linear-gradient(90deg, var(--el-fill-color) 25%, var(--el-fill-color-light) 50%, var(--el-fill-color) 75%);
        background-size: 200% 100%;
        animation: shimmer 1.5s infinite;
      }

      .skeleton-content {
        display: flex;
        flex-direction: column;
        gap: 8px;

        .skeleton-header {
          width: 60px;
          height: 12px;
          border-radius: 6px;
          background: linear-gradient(90deg, var(--el-fill-color) 25%, var(--el-fill-color-light) 50%, var(--el-fill-color) 75%);
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;
        }

        .skeleton-bubble {
          width: 200px;
          height: 16px;
          border-radius: 8px;
          background: linear-gradient(90deg, var(--el-fill-color) 25%, var(--el-fill-color-light) 50%, var(--el-fill-color) 75%);
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;

          &.short {
            width: 120px;
          }
        }
      }
    }
  }

  .messages-inner {
    padding: 24px 20px;
  }

  .message-item {
    display: flex;
    gap: 12px;
    margin-bottom: 24px;

    &.user {
      flex-direction: row-reverse;

      .message-header {
        flex-direction: row-reverse;
      }

      .message-bubble {
        background: var(--el-color-primary-light-8);
        border-radius: 12px 4px 12px 12px;
      }

      .message-actions {
        justify-content: flex-end;
      }
    }

    &.assistant {
      .message-bubble {
        background: var(--el-fill-color-lighter);
        border-radius: 4px 12px 12px 12px;
      }
    }

    .message-content {
      max-width: 70%;

      .message-header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;

        .sender {
          font-size: 12px;
          font-weight: 500;
          color: var(--el-text-color-secondary);
        }

        .time {
          font-size: 11px;
          color: var(--el-text-color-placeholder);
        }
      }

      .message-bubble {
        padding: 12px 16px;

        .message-text {
          font-size: 14px;
          line-height: 1.6;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .loading-text {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--el-text-color-secondary);
          font-size: 13px;
        }

        .loading-icon {
          animation: spin 1s linear infinite;
        }

        .message-markdown {
          font-size: 14px;
          line-height: 1.6;
          word-break: break-word;

          :deep(p) {
            margin: 5px 0;
          }

          :deep(pre) {
            margin: 12px 0;
            padding: 16px;
            background: #f6f8fa;
            border-radius: 8px;
          }

          :deep(code) {
            padding: 2px 6px;
            font-size: 13px;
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
      }

      .message-actions {
        display: flex;
        gap: 8px;
        margin-top: 8px;
      }
    }
  }
}

:global(.dark .chat-messages) {
  .message-markdown {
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

.cursor-icon {
  display: inline-block;
  margin-left: 4px;
  animation: blink 1s step-end infinite;
  vertical-align: middle;
  color: var(--el-text-color-placeholder);
}

@keyframes blink {
  50% { opacity: 0; }
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.message-enter-active {
  animation: slideIn 0.3s ease;
}

.message-leave-active {
  animation: slideIn 0.2s ease reverse;
}
</style>

<style lang="scss">
.chat-messages.markstream-vue {
  --code-bg: transparent !important;
}

.chat-messages.markstream-vue .shiki,
.chat-messages.markstream-vue .shiki .line,
.chat-messages.markstream-vue .code-block-container pre {
  background: transparent !important;
}

.dark .chat-messages pre.shiki,
.dark .chat-messages .shiki {
  background-color: #161618 !important;
  margin: 0 !important;
}

.dark .chat-messages .code-block-header {
  background: #2d2d2d !important;
  border-bottom-color: #3d3d3d !important;
  color: #8b949e !important;
}

.dark .chat-messages .lang-label {
  color: #8b949e !important;
}
</style>
