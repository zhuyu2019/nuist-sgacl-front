<template>
  <NuistAiRuntime
    ref="workspaceRef"
    v-bind="$attrs"
    :key="storageScopeKey"
    :mode="mode"
    :context-type="config.contextType"
    :context-id="config.contextId"
    :context-title="config.contextTitle"
    :selected-text="selectedText"
    :runtime-policy="config.runtimePolicy"
    :quick-actions="quickActions"
    :default-width="defaultWidth"
    :initial-conv-id="initialConvId"
    :initial-message-id="initialMessageId"
    @close="emit('close')"
    @insert-text="emit('insert-text', $event)"
    @apply-markdown-ai-result="emit('apply-markdown-ai-result', $event)"
    @resize="emit('resize', $event)"
  />
</template>

<script setup lang="ts">
import NuistAiRuntime from './modules/runtime/index.vue'
import { useAiWorkspaceConfig } from './composables/core/useAiWorkspaceConfig'
import type { AiContextType, AiQuickAction, AiRuntimePolicy, AiWorkspaceMode } from './types'
import type { MarkdownAiApplyPayload, MarkdownSelectionPayload } from '@/types/markdown-ai'

defineOptions({
  name: 'NuistAiWorkspace',
  inheritAttrs: false
})

interface Props {
  mode?: AiWorkspaceMode
  contextType?: AiContextType
  contextId?: string
  contextTitle?: string
  selectedText?: string
  runtimePolicy?: AiRuntimePolicy
  quickActions?: AiQuickAction[]
  defaultWidth?: number
  initialConvId?: string
  initialMessageId?: string
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'window',
  contextType: 'global',
  contextId: '',
  contextTitle: '',
  selectedText: '',
  runtimePolicy: undefined,
  quickActions: undefined,
  defaultWidth: 320,
  initialConvId: '',
  initialMessageId: ''
})

const emit = defineEmits<{
  close: []
  'insert-text': [text: string]
  'apply-markdown-ai-result': [payload: MarkdownAiApplyPayload]
  resize: [delta: number]
}>()

const workspaceRef = ref()

const { config, storageScopeKey } = useAiWorkspaceConfig({
  contextType: () => props.contextType,
  contextId: () => props.contextId,
  contextTitle: () => props.contextTitle,
  runtimePolicy: () => props.runtimePolicy
})

const mode = computed(() => (props.mode === 'window' ? 'window' : 'panel'))

defineExpose({
  cleanupCurrentEmptyConversation: () => workspaceRef.value?.cleanupCurrentEmptyConversation?.(),
  sendMarkdownSelectionAction: (payload: MarkdownSelectionPayload) =>
    workspaceRef.value?.sendMarkdownSelectionAction?.(payload)
})
</script>
