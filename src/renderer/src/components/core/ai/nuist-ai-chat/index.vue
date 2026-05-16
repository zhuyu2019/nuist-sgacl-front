<template>
  <div class="nuist-ai-chat">
    <ChatSidebar
      :conversations="conversations"
      :active-id="currentConvId"
      @new="handleNewConversation"
      @select="handleSelectConversation"
      @delete="handleDeleteConversation"
      @rename="handleRenameConversation"
      @settings="showSettingsDialog = true"
    />

    <div class="nuist-ai-chat-main">
      <AiMessageList
        :messages="messages"
        :streaming-id="streamingId"
        :streaming-chunk-count="streamingChunkCount"
        :loading="messagesLoading"
        :conversation-title="conversationTitle"
        context-type="global"
        custom-id="chat"
        @regenerate="handleRegenerate"
        @delete="handleDeleteMessage"
      >
        <template #empty>
          <ChatWelcome @select="handleSelectSuggestion" />
        </template>
      </AiMessageList>

      <AiInput
        ref="inputRef"
        :disabled="isGenerating"
        :show-stop="isGenerating"
        @send="handleSend"
        @stop="stopGeneration"
      >
        <template #prepend>
          <QuickActions :actions="quickActions" @action="handleQuickAction" />
          <template v-if="attachments.length > 0">
            <div class="attachments-preview">
              <div v-for="(file, index) in attachments" :key="index" class="attachment-item">
                <ElImage
                  v-if="file.type.startsWith('image/')"
                  :src="file.url"
                  fit="cover"
                  class="attachment-image"
                />
                <div v-else class="attachment-file">
                  <ElIcon :size="24"><Document /></ElIcon>
                  <span class="file-name">{{ file.name }}</span>
                </div>
                <ElIcon class="remove-btn" @click="removeAttachment(index)">
                  <Close />
                </ElIcon>
              </div>
            </div>
          </template>
        </template>

        <template #append>
          <AiActionButton
            icon="ri:atom-line"
            :text="deepThinking ? '深度思考中' : '深度思考'"
            type="primary"
            :size="28"
            :icon-size="14"
            shape="rounded"
            :radius="10"
            :active="deepThinking"
            @click="deepThinking = !deepThinking"
          />
          <ElDropdown
            trigger="click"
            placement="top-start"
            @command="(val: string) => aiSettings.updateContextSettings('global', { terminalPermission: val as any })"
          >
            <AiActionButton
              icon="ri:terminal-box-line"
              :text="terminalLabel"
              :type="terminalType"
              :size="28"
              :icon-size="14"
              shape="rounded"
              :radius="10"
              bordered
            />
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem command="ask" :class="{ 'is-active': terminalPermission === 'ask' }">
                  <div class="dropdown-option">
                    <NuistSvgIcon icon="ri:question-line" :size="14" />
                    <span>每次询问</span>
                    <NuistSvgIcon v-if="terminalPermission === 'ask'" icon="ri:check-line" :size="14" class="check-icon" />
                  </div>
                </ElDropdownItem>
                <ElDropdownItem command="trust" :class="{ 'is-active': terminalPermission === 'trust' }">
                  <div class="dropdown-option">
                    <NuistSvgIcon icon="ri:flashlight-line" :size="14" />
                    <span>完全托管</span>
                    <NuistSvgIcon v-if="terminalPermission === 'trust'" icon="ri:check-line" :size="14" class="check-icon" />
                  </div>
                </ElDropdownItem>
                <ElDropdownItem command="disabled" :class="{ 'is-active': terminalPermission === 'disabled' }">
                  <div class="dropdown-option">
                    <NuistSvgIcon icon="ri:forbid-line" :size="14" />
                    <span>禁用</span>
                    <NuistSvgIcon v-if="terminalPermission === 'disabled'" icon="ri:check-line" :size="14" class="check-icon" />
                  </div>
                </ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>
        </template>
      </AiInput>
    </div>

    <RenameDialog
      v-model:visible="renameDialogVisible"
      :title="renamingConv?.title"
      @confirm="handleConfirmRename"
    />

    <AiSettingsDialog v-model:visible="showSettingsDialog" context-type="global" />
    <NuistLocalToolConfirm
      :visible="showConfirm"
      :delegate="confirmingDelegate"
      @confirm="confirmAndExecute"
      @cancel="cancelExecute"
      @update:visible="showConfirm = $event"
    />
  </div>
</template>

<script setup lang="ts">
import { Document, Close } from '@element-plus/icons-vue'
import { setCustomComponents, MarkdownCodeBlockNode } from 'markstream-vue'
import ChatSidebar from './modules/chat-sidebar.vue'
import ChatWelcome from './modules/chat-welcome.vue'
import AiMessageList from '@/components/core/ai/shared/ai-message-list.vue'
import AiInput from '@/components/core/ai/shared/ai-input.vue'
import AiSettingsDialog from '@/components/core/ai/shared/ai-settings-dialog.vue'
import RenameDialog from './modules/rename-dialog.vue'
import AiActionButton from '@/components/core/ai/ai-action-button.vue'
import QuickActions from '@/components/core/ai/nuist-ai-assistant/modules/quick-actions.vue'
import CitationRef from '@/components/core/ai/shared/citation-ref.vue'
import { useChat } from './hooks/useChat'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import { useLocalToolcall } from '@/hooks/useLocalToolcall'
import NuistLocalToolConfirm from '@/components/core/ai/shared/nuist-local-tool-confirm.vue'
import './styles/index.scss'

setCustomComponents('chat', {
  code_block: MarkdownCodeBlockNode,
  'citation-ref': CitationRef
})

defineOptions({ name: 'NuistAiChat' })

interface Props {
  initialConvId?: string
}

const props = withDefaults(defineProps<Props>(), {
  initialConvId: ''
})

interface AttachmentFile {
  name: string
  type: string
  url: string
}

const {
  conversations,
  currentConvId,
  messages,
  streamingId,
  streamingChunkCount,
  isGenerating,
  messagesLoading,
  loadConversations,
  selectConversation,
  createConversation,
  deleteConversation,
  renameConversation,
  sendMessage,
  stopGeneration,
  regenerateMessage,
  deleteMessage
} = useChat('global', undefined, props.initialConvId)

const { showConfirm, confirmingDelegate, confirmAndExecute, cancelExecute } = useLocalToolcall()

const inputRef = ref()
const attachments = ref<AttachmentFile[]>([])
const deepThinking = ref(useAiSettingsStore().getContextSettings('global').defaultThinking)
watch(
  () => useAiSettingsStore().getContextSettings('global').defaultThinking,
  (val) => {
    deepThinking.value = val
  }
)
const aiSettings = useAiSettingsStore()
const terminalPermission = computed(() => aiSettings.getContextSettings('global').terminalPermission)
const terminalLabel = computed(() => {
  const map: Record<string, string> = { ask: '每次询问', trust: '完全托管', disabled: '禁用' }
  return map[terminalPermission.value] || '终端权限'
})
const terminalType = computed(() => {
  const map: Record<string, string> = { ask: 'default', trust: 'success', disabled: 'info' }
  return map[terminalPermission.value] || 'default'
})

const renameDialogVisible = ref(false)
const showSettingsDialog = ref(false)
const renamingConv = ref<any>(null)
const selectedText = ref('')

const quickActions = computed(() => [
  { key: 'explain', label: '解释', icon: 'ri:lightbulb-line', type: 'primary' as const },
  { key: 'translate', label: '翻译', icon: 'ri:translate-2', type: 'success' as const },
  { key: 'summarize', label: '总结', icon: 'ri:file-list-3-line', type: 'warning' as const },
  { key: 'keywords', label: '关键词', icon: 'ri:key-2-line', type: 'info' as const }
])

const conversationTitle = computed(() => {
  const conv = conversations.value.find((c) => c.id === currentConvId.value)
  return conv?.title || ''
})

const handleQuickAction = (key: string) => {
  const prompts: Record<string, string> = {
    explain: '请解释以下内容：\n\n',
    translate: '请翻译为中文：\n\n',
    summarize: '请总结以下内容：\n\n',
    keywords: '请提取以下内容的关键词：\n\n'
  }
  const prompt = prompts[key] || ''
  if (selectedText.value) {
    handleSend(prompt + selectedText.value)
  } else {
    inputRef.value?.setText(prompt)
  }
}

const handleSelectSuggestion = (text: string) => {
  inputRef.value?.setText(text)
}

const handleNewConversation = async () => {
  await createConversation()
}

const handleSelectConversation = async (convId: string) => {
  await selectConversation(convId)
}

const handleDeleteConversation = async (convId: string) => {
  await deleteConversation(convId)
}

const handleRenameConversation = (convId: string) => {
  renamingConv.value = conversations.value.find((c) => c.id === convId)
  renameDialogVisible.value = true
}

const handleConfirmRename = async (title: string) => {
  if (renamingConv.value) {
    await renameConversation(renamingConv.value.id, title)
    renamingConv.value = null
  }
}

const handleSend = async (text: string) => {
  await sendMessage(text, deepThinking.value)
}

const handleRegenerate = async (msg: any) => {
  await regenerateMessage(msg)
}

const handleDeleteMessage = async (msg: any) => {
  await deleteMessage(msg)
}

const removeAttachment = (index: number) => {
  attachments.value.splice(index, 1)
}

onMounted(() => {
  loadConversations()
})

onErrorCaptured((err) => {
  console.error('[NuistAiChat] 渲染错误:', err)
  return false
})
</script>

<style scoped lang="scss">
.attachments-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  .attachment-item {
    position: relative;
    width: 56px;
    height: 56px;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid var(--el-border-color-lighter);

    .attachment-image {
      width: 100%;
      height: 100%;
    }

    .attachment-file {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 100%;
      height: 100%;
      background: var(--el-fill-color-light);
      color: var(--el-text-color-secondary);

      .file-name {
        font-size: 10px;
        max-width: 48px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        margin-top: 2px;
      }
    }

    .remove-btn {
      position: absolute;
      top: 2px;
      right: 2px;
      width: 16px;
      height: 16px;
      background: rgba(0, 0, 0, 0.5);
      border-radius: 50%;
      color: #fff;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;

      &:hover {
        background: rgba(0, 0, 0, 0.7);
      }
    }
  }
}
</style>
