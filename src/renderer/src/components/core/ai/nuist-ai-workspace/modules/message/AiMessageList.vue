<template>
  <ElScrollbar
    ref="scrollbarRef"
    class="ai-message-list markstream-vue nuist-markstream-override"
    view-class="ai-message-scroll-view"
    :class="{ compact }"
    @scroll="handleScrollbarScroll"
  >
    <div v-if="loading && messages.length === 0" class="messages-loading">
      <slot name="skeleton">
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
      </slot>
    </div>

    <div v-else-if="messages.length === 0" class="empty-state">
      <slot name="empty">
        <NuistSvgIcon icon="ri:robot-line" :size="40" />
        <p>有什么我可以帮你的？</p>
      </slot>
    </div>

    <div v-else class="messages-inner">
      <div
        v-if="shouldVirtualizeMessages && virtualTopSpacer > 0"
        class="message-virtual-spacer"
        :style="{ height: `${virtualTopSpacer}px` }"
      />
      <div
        v-for="msg in renderedMessages"
        :key="msg.id"
        :data-message-id="msg.id"
        :class="['message-item', msg.role, { 'search-focused': msg.id === focusedMessageId }]"
      >
        <!-- user / assistant -->
        <ElAvatar
          :size="compact ? 28 : 36"
          :src="msg.role === 'assistant' ? aiAvatarSrc : userAvatar"
        />
        <div class="message-content">
          <div class="message-header">
            <slot name="header" :message="msg">
              <span class="sender">{{
                msg.role === 'assistant' ? contextSettings.name : '我'
              }}</span>
              <span class="time">{{ formatTime(msg.createdAt) }}</span>
            </slot>
          </div>
          <template
            v-for="displayEvents in [getResolvedDisplayEvents(msg)]"
            :key="`${msg.id}-events`"
          >
            <template v-if="displayEvents.length">
              <template v-for="(seg, segIndex) in displayEvents" :key="seg.id">
                <ChainSegment
                  :dot-color="getSegmentDotColor(seg)"
                  :branch="seg.type === 'agent'"
                  :first="segIndex === 0"
                  :last="segIndex === displayEvents.length - 1"
                >
                  <MessageReplySegment
                    v-if="seg.type === 'reply'"
                    :content="getMarkdownContent(seg.content || '', msg.citations)"
                    :final="!isStreamingMessage(msg)"
                    :streaming="isStreamingMessage(msg)"
                    :custom-id="customId"
                    :custom-html-tags="['citation-ref']"
                  />
                  <MessageThinkingSegment
                    v-else-if="seg.type === 'thinking'"
                    :title="getThinkingTitle(msg, seg)"
                    :status="getThinkingStatus(msg, seg)"
                    :expanded="isThinkingExpanded(msg.id, seg)"
                    :current="isCurrentThinkingSegment(msg, seg)"
                    :content="seg.thinkingContent"
                    @toggle="toggleThinkingExpanded(msg.id, seg)"
                  />
                  <MessageAgentSegment
                    v-else-if="seg.type === 'agent'"
                    :segment="seg"
                    :status="
                      seg.result ? getSegmentToggleStatus(isAgentExpanded(msg.id, seg)) : '执行中'
                    "
                    :duration="seg.totalTime ? formatDuration(seg.totalTime * 1000) : ''"
                    :expanded="isAgentExpanded(msg.id, seg)"
                    @toggle="toggleAgentExpanded(msg.id, seg)"
                  />
                  <MessageToolSegment
                    v-else-if="seg.type === 'tool_group' && getGroupedToolCalls(seg).length"
                    :tools="getGroupedToolCalls(seg)"
                    :icon="getToolSegmentIcon(seg)"
                    :title="getToolSegmentTitle(seg)"
                    :status="getToolTimelineStatus(msg.id, seg)"
                    :duration="seg.toolDuration ? `${seg.toolDuration.toFixed(1)}s` : ''"
                    :expanded="isToolGroupExpanded(msg.id, seg)"
                    :active="isToolSegmentRunning(seg)"
                    :helpers="toolRenderHelpers"
                    :is-tool-expanded="(tc) => isToolExpanded(msg.id, tc)"
                    :custom-id="customId"
                    @toggle-group="toggleToolGroupExpanded(msg.id, seg)"
                    @toggle-tool="toggleToolExpanded(msg.id, $event)"
                    @copy="handleCopy"
                    @open-path="handleOpenToolPath"
                    @open-folder="handleOpenToolFolder"
                    @rerun-terminal="emit('rerunTerminal', $event)"
                    @diagnose-terminal="emit('diagnoseTerminal', $event)"
                  />
                </ChainSegment>
              </template>
            </template>
          </template>
          <!-- 隐藏 tool-call-only 中间轮的空 bubble -->
          <div v-if="shouldShowMessageBubble(msg)" class="message-bubble">
            <div v-if="msg.role === 'assistant'" class="message-markdown">
              <template v-if="msg.id === streamingId && !msg.content">
                <div class="message-text loading-text">
                  <NuistSvgIcon icon="ri:loader-4-line" :size="16" class="loading-icon" />
                  <span>正在等待 AI 响应...</span>
                </div>
              </template>
              <template v-else>
                <AiProgressiveMarkdown
                  :content="getMarkdownContent(msg.content || '', msg.citations)"
                  :final="!isStreamingMessage(msg)"
                  :streaming="isStreamingMessage(msg)"
                  :custom-id="customId"
                  :custom-html-tags="['citation-ref']"
                />
              </template>
            </div>
            <div
              v-else
              class="message-text-wrap"
              :class="{
                'is-collapsed': shouldClampUserMessage(msg),
                'is-expanded': isUserMessageExpanded(msg.id)
              }"
            >
              <div
                class="message-text"
                :class="{ 'is-clamped': shouldClampUserMessage(msg) }"
                :data-user-message-text-id="msg.id"
              >
                {{ msg.content }}
              </div>
              <button
                v-if="shouldShowUserMessageToggle(msg)"
                type="button"
                class="message-expand-btn"
                @click="toggleUserMessageExpanded(msg.id)"
              >
                {{ isUserMessageExpanded(msg.id) ? '收起' : '展开' }}
              </button>
            </div>
          </div>
          <div
            v-if="
              msg.id === streamingId &&
              streamHealth &&
              streamHealth.status !== 'idle' &&
              streamHealth.status !== 'streaming'
            "
            :class="['stream-health-card', streamHealth.status]"
          >
            <NuistSvgIcon
              :icon="
                streamHealth.status === 'recovering'
                  ? 'ri:loader-4-line'
                  : 'ri:signal-wifi-error-line'
              "
              :size="14"
              :class="{ spinning: streamHealth.status === 'recovering' }"
            />
            <span>{{ getStreamHealthText() }}</span>
            <button
              type="button"
              :disabled="streamHealth.status === 'recovering'"
              @click="emit('recoverStream')"
            >
              补拉结果
            </button>
            <button type="button" @click="emit('stopStream')">停止生成</button>
          </div>
          <template v-for="actionState in [getMessageActionState(msg)]" :key="`${msg.id}-actions`">
            <div class="message-actions">
              <slot name="actions" :message="msg">
                <ElTooltip
                  v-for="action in actionState.primary"
                  :key="action.key"
                  :content="action.label"
                  placement="top"
                  :show-after="300"
                >
                  <NuistActionButton
                    :icon="action.icon"
                    :type="action.type || 'default'"
                    :bordered="false"
                    shape="rounded"
                    :radius="compact ? 4 : 6"
                    @click="handleMessageAction(action.key, msg)"
                  />
                </ElTooltip>
                <ElDropdown
                  v-if="actionState.more.length"
                  trigger="click"
                  placement="top-start"
                  @command="(key: string) => handleMessageAction(key, msg)"
                >
                  <NuistActionButton
                    icon="ri:more-2-fill"
                    :bordered="false"
                    shape="rounded"
                    :radius="compact ? 4 : 6"
                  />
                  <template #dropdown>
                    <ElDropdownMenu class="message-action-menu">
                      <ElDropdownItem
                        v-for="action in actionState.more"
                        :key="action.key"
                        :command="action.key"
                        :class="{ 'is-danger': action.type === 'danger' }"
                      >
                        <span class="message-action-menu__item">
                          <NuistSvgIcon :icon="action.icon" :size="14" />
                          <span>{{ action.label }}</span>
                        </span>
                      </ElDropdownItem>
                    </ElDropdownMenu>
                  </template>
                </ElDropdown>
              </slot>
              <div v-if="actionState.usage.totalTokens || msg.duration_ms" class="message-footer">
                <span v-if="actionState.usage.promptTokens > 0" class="token-item token-prompt"
                  >输入：{{ actionState.usage.promptTokens }}</span
                >
                <span
                  v-if="actionState.usage.reasoningTokens > 0"
                  class="token-item token-reasoning"
                  >思考：{{ actionState.usage.reasoningTokens }}</span
                >
                <span
                  v-if="actionState.usage.completionTokens > 0"
                  class="token-item token-completion"
                  >输出：{{
                    Math.max(
                      0,
                      actionState.usage.completionTokens - actionState.usage.reasoningTokens
                    )
                  }}</span
                >
                <span v-if="actionState.usage.totalTokens > 0" class="token-item token-total"
                  >总消耗：{{ actionState.usage.totalTokens }}</span
                >
                <span v-if="msg.duration_ms" class="token-item token-duration"
                  >耗时：{{ formatDuration(msg.duration_ms) }}</span
                >
              </div>
            </div>
          </template>
        </div>
      </div>
      <div
        v-if="shouldVirtualizeMessages && virtualBottomSpacer > 0"
        class="message-virtual-spacer"
        :style="{ height: `${virtualBottomSpacer}px` }"
      />
    </div>
  </ElScrollbar>
</template>

<script setup lang="ts">
import 'markstream-vue/index.css'
import './styles/ai-message-markdown-theme.scss'
import '@styles/core/nuist-markstream-override.scss'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import AiProgressiveMarkdown from './markdown/AiProgressiveMarkdown.vue'
import MessageAgentSegment from './segments/MessageAgentSegment.vue'
import MessageReplySegment from './segments/MessageReplySegment.vue'
import MessageThinkingSegment from './segments/MessageThinkingSegment.vue'
import MessageToolSegment from './segments/MessageToolSegment.vue'
import aiAvatar from '@/assets/images/avatar/avatar10.webp'
import defaultUserAvatar from '@/assets/images/avatar/avatar5.webp'
import { useUserStore } from '@/store/modules/user'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import ChainSegment from './segments/ChainSegment.vue'
import { exportAiMessageMarkdown } from '../../composables/features/export-conversation'
import type { ToolRenderHelpers } from '../../types/tools'
import {
  getMessageEvents as resolveMessageEvents,
  isInternalTimelineTool,
  type MessageEventItem,
  type ToolAskAnswer,
  type ToolCallEventItem
} from '../../composables/infra/message-events'
import { getMessageTokenUsage } from '../../composables/infra/message-usage'
import { getTaskAutoSelectionPanel } from '../../composables/infra/task-auto-selection'
import { isTaskToolName } from '../../composables/infra/tool-metadata'

defineOptions({ name: 'AiMessageList' })

type ToolCallItem = ToolCallEventItem

interface ToolRound {
  calls: ToolCallItem[]
  thinkingContent?: string
  showThinking?: boolean
}

type Segment = any

type MessageActionType =
  | 'copy'
  | 'regenerate'
  | 'delete'
  | 'export'
  | 'compactFrom'
  | 'compactUpto'
  | 'continue'
  | 'retryFailed'
  | 'viewTrace'
  | 'addToNote'
  | 'insertToEditor'
  | 'replaceSelection'
  | 'insertAfterSelection'
  | 'previewDiff'
  | 'compileCheck'
  | 'quote'
  | 'editResend'

interface MessageActionItem {
  key: MessageActionType
  label: string
  icon: string
  type?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'
}

interface MessageItem {
  id: string
  role: 'user' | 'assistant'
  content?: string
  citations?: any[]
  createdAt?: string
  events?: MessageEventItem[]
  segments?: Segment[]
  thinkingContent?: string
  showThinking?: boolean
  toolCalls?: ToolCallItem[]
  toolRounds?: ToolRound[]
  showToolCalls?: boolean
  usage?: Record<string, any>
  runMeta?: Record<string, any>
  agentEvents?: any[]
  runTrace?: { events?: any[] }
  total_tokens?: number
  prompt_tokens?: number
  completion_tokens?: number
  reasoning_tokens?: number
  duration_ms?: number
}

const props = defineProps<{
  messages: MessageItem[]
  streamingId?: string
  streamingChunkCount?: number
  streamHealth?: {
    status: 'idle' | 'streaming' | 'stalled' | 'recovering' | 'recovered'
    idleSeconds: number
    message?: string
  }
  loading?: boolean
  compact?: boolean
  customId?: string
  conversationTitle?: string
  contextType?: string
  focusMessageId?: string
}>()

const emit = defineEmits<{
  regenerate: [message: MessageItem]
  delete: [message: MessageItem]
  compactFrom: [message: MessageItem]
  compactUpto: [message: MessageItem]
  rerunTerminal: [segment: Segment]
  diagnoseTerminal: [segment: Segment]
  messageAction: [action: MessageActionType, message: MessageItem]
  recoverStream: []
  stopStream: []
}>()

function processCitations(content: string, citations?: any[]): string {
  return content.replace(/\[(\d+)\]/g, (_match, num) => {
    const c = citations?.find((x: any) => x.index === Number(num))
    if (c) {
      return `<citation-ref idx="${num}" title="${(c.title || '').replace(/"/g, '&quot;')}" doc-id="${(c.doc_id || '').replace(/"/g, '&quot;')}" chunk-index="${c.chunk_index ?? 0}" kb-id="${(c.kb_id || '').replace(/"/g, '&quot;')}">[${num}]</citation-ref>`
    }
    return `<citation-ref idx="${num}">[${num}]</citation-ref>`
  })
}

function getMarkdownContent(content: string, citations?: any[]): string {
  return processCitations(content, citations)
}

const getMessageEvents = (message: MessageItem): MessageEventItem[] => {
  if (message.role !== 'assistant') return []
  return resolveMessageEvents(message)
}

const syntheticToolGroupMap = new Map<string, MessageEventItem>()

const isTerminalToolCall = (tc: ToolCallItem): boolean => {
  const name = normalizeToolName(tc?.name)
  return name === 'bash'
}

const isTerminalFamilyToolCall = (tc: ToolCallItem): boolean => {
  const name = normalizeToolName(tc?.name)
  return isTerminalToolCall(tc) || ['bash_output', 'wait', 'kill_shell'].includes(name)
}

const terminalEventToToolCall = (
  event: Extract<MessageEventItem, { type: 'terminal' }>
): ToolCallItem =>
  ({
    id: String(event.toolCallId || event.id || `terminal-${Date.now()}`),
    name: 'bash',
    label: getTerminalTitle(event),
    icon: 'terminal-box',
    category: 'terminal',
    arguments: {
      command: event.command || '',
      description: event.description || '',
      workdir: event.workdir || ''
    },
    result:
      event.output || event.stdout || event.stderr
        ? JSON.stringify({
            stdout: event.stdout || event.output || '',
            stderr: event.stderr || '',
            exitCode: event.exitCode
          })
        : undefined,
    status: event.status,
    approvalId: event.approvalId,
    approved: event.approved,
    approvalRemembered: event.approvalRemembered,
    _expanded: event.showTerminal !== false,
    command: event.command,
    description: event.description,
    workdir: event.workdir,
    output: event.output,
    stdout: event.stdout,
    stderr: event.stderr,
    exitCode: event.exitCode,
    duration: event.duration
  }) as ToolCallItem

const terminalEventToToolGroup = (
  event: Extract<MessageEventItem, { type: 'terminal' }>
): Extract<MessageEventItem, { type: 'tool_group' }> => ({
  id: `${event.id || event.toolCallId || 'terminal'}-group`,
  type: 'tool_group',
  label: '终端命令',
  calls: [terminalEventToToolCall(event)],
  showToolCalls: event.showTerminal !== false,
  toolDuration: event.duration
})

const mergeToolGroupsByThinkingInterval = (events: MessageEventItem[]): MessageEventItem[] => {
  const result: MessageEventItem[] = []
  let interval: MessageEventItem[] = []

  const flushInterval = () => {
    if (!interval.length) return
    const firstToolIndex = interval.findIndex((event) => event.type === 'tool_group')
    if (firstToolIndex === -1) {
      result.push(...interval)
      interval = []
      return
    }

    const toolGroups = interval.filter(
      (event): event is Extract<MessageEventItem, { type: 'tool_group' }> =>
        event.type === 'tool_group'
    )
    const mergedTool = toolGroups.reduce((merged, event) => ({
      ...merged,
      id: `${merged.id}::${event.id}`,
      label: merged.label || event.label || '工具调用',
      calls: [...(Array.isArray(merged.calls) ? merged.calls : []), ...event.calls],
      showToolCalls: merged.showToolCalls !== false || event.showToolCalls !== false,
      toolDuration: Number(merged.toolDuration || 0) + Number(event.toolDuration || 0)
    }))

    interval.forEach((event, index) => {
      if (event.type === 'tool_group') {
        if (index === firstToolIndex && getVisibleToolCalls(mergedTool).length) {
          result.push(mergedTool)
        }
        return
      }
      result.push(event)
    })
    interval = []
  }

  for (const event of events) {
    if (event.type === 'thinking') {
      flushInterval()
      result.push(event)
      continue
    }
    interval.push(event)
  }

  flushInterval()
  return result
}

const getDisplayMessageEvents = (message: MessageItem): MessageEventItem[] => {
  const events = getMessageEvents(message)
  const groupedPreviewCalls = new Map<string, ToolCallItem[]>()
  const groupedPreviewInserted = new Set<string>()

  for (const event of events) {
    if (event.type !== 'tool_preview') continue
    const previewCall = event.call
    if (!previewCall) continue
    if (!shouldShowStandalonePreviewTool(previewCall)) continue
    const key = getToolGroupKey(event)
    const list = groupedPreviewCalls.get(key) || []
    list.push(previewCall)
    groupedPreviewCalls.set(key, list)
  }

  const displayEvents: MessageEventItem[] = []

  events.forEach((event) => {
    if (event.type === 'thinking') {
      if (shouldShowThinkingEvent(message, event)) {
        displayEvents.push(event)
      }
      return
    }

    if (event.type === 'tool_group') {
      const key = getToolGroupKey(event)
      const previewCalls = groupedPreviewCalls.get(key) || []
      if (!previewCalls.length) {
        if (getVisibleToolCalls(event).length) displayEvents.push(event)
      } else {
        groupedPreviewInserted.add(key)
        const mergedCalls = [...(Array.isArray(event.calls) ? event.calls : [])]
        const existingIds = new Set(mergedCalls.map((call) => call.id))
        for (const previewCall of previewCalls) {
          if (existingIds.has(previewCall.id)) continue
          mergedCalls.push(previewCall)
          existingIds.add(previewCall.id)
        }
        event.calls = mergedCalls
        displayEvents.push(event)
      }
      return
    }

    if (event.type === 'tool_preview') {
      if (!shouldShowStandalonePreviewTool(event.call)) return
      const key = getToolGroupKey(event)
      if (groupedPreviewInserted.has(key)) return
      const previewCalls = groupedPreviewCalls.get(key) || []
      if (!previewCalls.length) return
      groupedPreviewInserted.add(key)
      const syntheticKey = `${message.id}:${key}`
      const cached =
        syntheticToolGroupMap.get(syntheticKey) ||
        ({
          id: `${key}-synthetic`,
          type: 'tool_group',
          label: '工具调用',
          calls: previewCalls,
          showToolCalls: true
        } as MessageEventItem)
      if (cached.type === 'tool_group') {
        cached.calls = previewCalls
        if (typeof cached.showToolCalls !== 'boolean') {
          cached.showToolCalls = true
        }
        if (typeof cached.label !== 'string' || !cached.label.trim()) {
          cached.label = '工具调用'
        }
      }
      syntheticToolGroupMap.set(syntheticKey, cached)
      if (cached.type === 'tool_group' && getVisibleToolCalls(cached).length) {
        displayEvents.push(cached)
      }
      return
    }

    if (event.type === 'terminal') {
      displayEvents.push(terminalEventToToolGroup(event))
      return
    }

    displayEvents.push(event)
  })

  return mergeToolGroupsByThinkingInterval(displayEvents)
}

interface DisplayEventCacheEntry {
  signature: string
  events: MessageEventItem[]
}

const displayEventCache = new Map<string, DisplayEventCacheEntry>()

const getToolCallSignature = (call: any): string =>
  [
    call?.id || '',
    call?.name || '',
    call?.status || '',
    call?.approvalId || '',
    call?.askId || '',
    call?.jobId || '',
    String(call?.result || '').length,
    String(call?.agentResult || '').length,
    String(call?.output || '').length,
    String(call?.stdout || '').length,
    String(call?.stderr || '').length,
    Array.isArray(call?.questions) ? call.questions.length : 0,
    Array.isArray(call?.answers) ? call.answers.length : 0,
    Array.isArray(call?.agentMessages) ? call.agentMessages.length : 0,
    Number(call?.tokenUsage?.total_tokens || call?.tokenUsage?.totalTokens || 0),
    JSON.stringify(call?.arguments || {}),
    JSON.stringify(call?.raw || {}),
    Array.isArray(call?.subCalls)
      ? call.subCalls.map((subCall: any) => getToolCallSignature(subCall)).join(',')
      : ''
  ].join(':')

const getItemSignature = (item: any): string =>
  [
    item?.id || '',
    item?.type || '',
    item?.name || '',
    item?.status || '',
    item?.approvalId || '',
    item?.askId || '',
    item?.jobId || '',
    String(item?.content || '').length,
    String(item?.thinkingContent || '').length,
    String(item?.result || '').length,
    String(item?.agentResult || '').length,
    String(item?.output || '').length,
    String(item?.stdout || '').length,
    String(item?.stderr || '').length,
    Array.isArray(item?.calls) ? item.calls.length : 0,
    Array.isArray(item?.calls)
      ? item.calls.map((call: any) => getToolCallSignature(call)).join('|')
      : '',
    Array.isArray(item?.subCalls) ? item.subCalls.length : 0,
    Array.isArray(item?.subCalls)
      ? item.subCalls.map((subCall: any) => getToolCallSignature(subCall)).join('|')
      : '',
    Array.isArray(item?.agentMessages) ? item.agentMessages.length : 0,
    item?.toolDuration || '',
    item?.call?.id || '',
    item?.call?.status || '',
    String(item?.call?.result || '').length,
    item?.call ? getToolCallSignature(item.call) : ''
  ].join(':')

const getListSignature = (items?: any[]): string => {
  const list = Array.isArray(items) ? items : []
  if (!list.length) return '0'
  return `${list.length}:${list.map(getItemSignature).join('|')}`
}

const getMessageDisplaySignature = (message: MessageItem): string =>
  [
    aiSettingsStore.planMode ? 'plan' : 'normal',
    message.id,
    message.role,
    String(message.content || '').length,
    String(message.thinkingContent || '').length,
    Array.isArray(message.citations) ? message.citations.length : 0,
    message.showThinking === false ? 'hide-thinking' : 'show-thinking',
    message.showToolCalls === false ? 'hide-tools' : 'show-tools',
    getListSignature(message.events as any[]),
    getListSignature(message.segments as any[]),
    getListSignature(message.toolCalls as any[]),
    getListSignature(message.toolRounds as any[])
  ].join('|')

const getResolvedDisplayEvents = (message: MessageItem): MessageEventItem[] => {
  const signature = getMessageDisplaySignature(message)
  const cached = displayEventCache.get(message.id)
  if (cached?.signature === signature) return cached.events
  const events = getDisplayMessageEvents(message)
  displayEventCache.set(message.id, { signature, events })
  return events
}

const cleanupMessageCaches = () => {
  const activeIds = new Set(props.messages.map((message) => message.id))
  for (const key of displayEventCache.keys()) {
    if (!activeIds.has(key)) displayEventCache.delete(key)
  }
  for (const key of syntheticToolGroupMap.keys()) {
    const messageId = key.split(':')[0]
    if (!activeIds.has(messageId)) syntheticToolGroupMap.delete(key)
  }
  for (const state of [
    agentExpandedState,
    thinkingExpandedState,
    toolGroupExpandedState,
    toolItemExpandedState
  ]) {
    for (const key of Object.keys(state)) {
      const messageId = key.split(':')[0]
      if (!activeIds.has(messageId)) delete state[key]
    }
  }
  for (const key of Array.from(userTouchedTimelineState)) {
    const messageId = key.split(':')[0]
    if (!activeIds.has(messageId)) userTouchedTimelineState.delete(key)
  }
  for (const key of Object.keys(userMessageExpandedState)) {
    if (!activeIds.has(key)) delete userMessageExpandedState[key]
  }
  for (const key of Object.keys(userMessageOverflowState)) {
    if (!activeIds.has(key)) delete userMessageOverflowState[key]
  }
}

const getMessageFooterUsage = (message: MessageItem) => getMessageTokenUsage(message)

const isStreamingMessage = (message: MessageItem): boolean =>
  Boolean(props.streamingId && message.id === props.streamingId)

const userStore = useUserStore()
const aiSettingsStore = useAiSettingsStore()
const scrollbarRef = ref<any>(null)
const focusedMessageId = ref('')
const stickToBottom = ref(true)
const virtualScrollTop = ref(0)
const virtualClientHeight = ref(0)
const agentExpandedState = reactive<Record<string, boolean>>({})
const toolGroupExpandedState = reactive<Record<string, boolean>>({})
const toolItemExpandedState = reactive<Record<string, boolean>>({})
const thinkingExpandedState = reactive<Record<string, boolean>>({})
const userTouchedTimelineState = new Set<string>()
let focusTimer: ReturnType<typeof setTimeout> | null = null
let updateRafId: number | null = null
let scrollRafId: number | null = null
let scrollTrackRafId: number | null = null
let contentResizeObserver: ResizeObserver | null = null
let observedScrollView: Element | null = null
let observedLastMessage: Element | null = null
const BOTTOM_STICK_THRESHOLD = 120
const TIMELINE_AUTO_COLLAPSE_THRESHOLD = 40
const RECENT_TIMELINE_EXPAND_COUNT = 8
const MESSAGE_VIRTUALIZE_THRESHOLD = 160
const MESSAGE_VIRTUAL_OVERSCAN = 8
const MESSAGE_MIN_ESTIMATED_HEIGHT = 96
const MESSAGE_MAX_ESTIMATED_HEIGHT = 420
const USER_MESSAGE_COLLAPSE_LINES = 3
const USER_MESSAGE_COLLAPSE_CHAR_THRESHOLD = 120

const userAvatar = computed(() => userStore.info?.avatar || defaultUserAvatar)

const contextSettings = computed(() => {
  if (props.contextType) {
    return aiSettingsStore.getContextSettings(props.contextType)
  }
  return { avatar: '', name: 'AI 助手' }
})

const aiAvatarSrc = computed(() => contextSettings.value.avatar || aiAvatar)

const shouldVirtualizeMessages = computed(
  () => props.messages.length > MESSAGE_VIRTUALIZE_THRESHOLD && !props.loading
)

const estimateMessageHeight = (message: MessageItem): number => {
  if (message.role === 'user') {
    const lines = Math.ceil(String(message.content || '').length / 72)
    return clampMessageHeight(92 + lines * 18)
  }

  const contentLength = String(message.content || '').length
  const eventCount =
    (Array.isArray(message.events) ? message.events.length : 0) +
    (Array.isArray(message.segments) ? message.segments.length : 0) +
    (Array.isArray(message.toolCalls) ? message.toolCalls.length : 0)
  const lines = Math.ceil(contentLength / 88)
  return clampMessageHeight(128 + lines * 18 + Math.min(eventCount, 8) * 44)
}

const estimatedMessageHeights = computed(() => props.messages.map(estimateMessageHeight))

const estimatedOffsets = computed(() => {
  const offsets: number[] = []
  let top = 0
  for (const height of estimatedMessageHeights.value) {
    offsets.push(top)
    top += height
  }
  return offsets
})

const estimatedTotalHeight = computed(() =>
  estimatedMessageHeights.value.reduce((total, height) => total + height, 0)
)

const virtualWindow = computed(() => {
  const total = props.messages.length
  if (!shouldVirtualizeMessages.value) {
    return { start: 0, end: total, top: 0, bottom: 0 }
  }

  const scrollTop = Math.max(0, virtualScrollTop.value)
  const viewportHeight = virtualClientHeight.value || 720
  const offsets = estimatedOffsets.value
  const heights = estimatedMessageHeights.value
  let start = offsets.findIndex((offset, index) => offset + heights[index] >= scrollTop)
  if (start < 0) start = Math.max(0, total - MESSAGE_VIRTUAL_OVERSCAN * 2)
  let end = start
  const visibleBottom = scrollTop + viewportHeight
  while (end < total && offsets[end] <= visibleBottom) end += 1

  start = Math.max(0, start - MESSAGE_VIRTUAL_OVERSCAN)
  end = Math.min(total, Math.max(end + MESSAGE_VIRTUAL_OVERSCAN, start + 1))

  const top = offsets[start] || 0
  const renderedHeight = heights.slice(start, end).reduce((sum, height) => sum + height, 0)
  const bottom = Math.max(0, estimatedTotalHeight.value - top - renderedHeight)
  return { start, end, top, bottom }
})

const renderedMessages = computed(() =>
  shouldVirtualizeMessages.value
    ? props.messages.slice(virtualWindow.value.start, virtualWindow.value.end)
    : props.messages
)

const virtualTopSpacer = computed(() => virtualWindow.value.top)
const virtualBottomSpacer = computed(() => virtualWindow.value.bottom)
const userMessageExpandedState = reactive<Record<string, boolean>>({})
const userMessageOverflowState = reactive<Record<string, boolean>>({})

const recentTimelineExpandedMessageIds = computed(() => {
  if (props.messages.length <= TIMELINE_AUTO_COLLAPSE_THRESHOLD) return null
  const ids = new Set<string>()
  props.messages.slice(-RECENT_TIMELINE_EXPAND_COUNT).forEach((message) => ids.add(message.id))
  if (props.streamingId) ids.add(props.streamingId)
  if (focusedMessageId.value) ids.add(focusedMessageId.value)
  return ids
})

const MESSAGE_ACTION_META: Record<MessageActionType, MessageActionItem> = {
  copy: { key: 'copy', label: '复制', icon: 'ri:file-copy-line' },
  regenerate: { key: 'regenerate', label: '重新生成', icon: 'ri:refresh-line' },
  delete: { key: 'delete', label: '删除', icon: 'ri:delete-bin-line', type: 'danger' },
  export: { key: 'export', label: '导出 Markdown', icon: 'ri:file-download-line' },
  compactFrom: { key: 'compactFrom', label: '从此处压缩', icon: 'ri:expand-diagonal-line' },
  compactUpto: { key: 'compactUpto', label: '压缩到此处', icon: 'ri:collapse-diagonal-line' },
  continue: { key: 'continue', label: '继续', icon: 'ri:play-list-add-line', type: 'primary' },
  retryFailed: {
    key: 'retryFailed',
    label: '重试失败步骤',
    icon: 'ri:restart-line',
    type: 'warning'
  },
  viewTrace: { key: 'viewTrace', label: '查看轨迹', icon: 'ri:route-line' },
  addToNote: {
    key: 'addToNote',
    label: '加入笔记',
    icon: 'ri:sticky-note-add-line',
    type: 'success'
  },
  insertToEditor: { key: 'insertToEditor', label: '插入正文', icon: 'ri:insert-row-bottom' },
  replaceSelection: { key: 'replaceSelection', label: '替换选区', icon: 'ri:swap-line' },
  insertAfterSelection: {
    key: 'insertAfterSelection',
    label: '插入到后面',
    icon: 'ri:insert-row-bottom'
  },
  previewDiff: {
    key: 'previewDiff',
    label: '预览 Diff',
    icon: 'ri:git-compare-line',
    type: 'primary'
  },
  compileCheck: { key: 'compileCheck', label: '编译检查', icon: 'ri:bug-line', type: 'warning' },
  quote: { key: 'quote', label: '引用追问', icon: 'ri:chat-quote-line' },
  editResend: { key: 'editResend', label: '编辑后重发', icon: 'ri:edit-line' }
}

const getUserMessageText = (message: MessageItem): string => String(message.content || '')

const mayNeedUserMessageCollapse = (message: MessageItem): boolean => {
  if (message.role !== 'user') return false
  const text = getUserMessageText(message)
  if (!text.trim()) return false
  return (
    text.split(/\r?\n/).length > USER_MESSAGE_COLLAPSE_LINES ||
    text.length > USER_MESSAGE_COLLAPSE_CHAR_THRESHOLD
  )
}

const isUserMessageExpanded = (messageId: string): boolean =>
  Boolean(userMessageExpandedState[messageId])

const shouldShowUserMessageToggle = (message: MessageItem): boolean =>
  message.role === 'user' && Boolean(userMessageOverflowState[message.id])

const shouldClampUserMessage = (message: MessageItem): boolean =>
  shouldShowUserMessageToggle(message) && !isUserMessageExpanded(message.id)

const toggleUserMessageExpanded = (messageId: string) => {
  userMessageExpandedState[messageId] = !isUserMessageExpanded(messageId)
  nextTick(() => {
    scheduleScrollbarUpdate()
    refreshUserMessageOverflowState()
  })
}

const refreshUserMessageOverflowState = () => {
  nextTick(() => {
    const wrap = getScrollWrap()
    if (!wrap) return
    const activeIds = new Set(props.messages.map((message) => message.id))
    wrap.querySelectorAll<HTMLElement>('[data-user-message-text-id]').forEach((el) => {
      const messageId = el.dataset.userMessageTextId || ''
      const message = props.messages.find((item) => item.id === messageId)
      if (!message || message.role !== 'user') return
      const lineHeight = Number.parseFloat(getComputedStyle(el).lineHeight) || 22
      const maxCollapsedHeight = lineHeight * USER_MESSAGE_COLLAPSE_LINES + 1
      const width = el.getBoundingClientRect().width
      const clone = el.cloneNode(true) as HTMLElement
      clone.classList.remove('is-clamped')
      clone.removeAttribute('data-user-message-text-id')
      clone.style.position = 'absolute'
      clone.style.visibility = 'hidden'
      clone.style.pointerEvents = 'none'
      clone.style.inset = '0 auto auto -9999px'
      clone.style.width = `${width}px`
      clone.style.maxHeight = 'none'
      clone.style.overflow = 'visible'
      el.parentElement?.appendChild(clone)
      const fullHeight = clone.scrollHeight
      clone.remove()
      userMessageOverflowState[messageId] =
        mayNeedUserMessageCollapse(message) && fullHeight > maxCollapsedHeight
    })
    for (const key of Object.keys(userMessageOverflowState)) {
      if (!activeIds.has(key)) delete userMessageOverflowState[key]
    }
  })
}

const toActions = (keys: MessageActionType[]): MessageActionItem[] =>
  keys.map((key) => MESSAGE_ACTION_META[key])

const getMessagePlainText = (message: MessageItem): string => {
  const content = String(message.content || '').trim()
  if (content) return content

  const events = getResolvedDisplayEvents(message)
  const eventText = events
    .filter((event) => event.type === 'reply')
    .map((event: any) => String(event.content || ''))
    .join('')
    .trim()
  if (eventText) return eventText

  return events
    .flatMap((event: any) => (event.type === 'tool_group' ? event.calls || [] : []))
    .map((call: ToolCallItem) => getTaskAgentResult(call) || String(call.result || ''))
    .filter(Boolean)
    .join('\n\n')
    .trim()
}

const hasTraceEvents = (message: MessageItem): boolean => {
  if (message.role !== 'assistant') return false
  return getResolvedDisplayEvents(message).some((event) =>
    ['thinking', 'tool_group', 'tool_preview', 'terminal', 'agent'].includes(event.type)
  )
}

const hasFailedStep = (message: MessageItem): boolean => {
  return getResolvedDisplayEvents(message).some((event: any) => {
    if (event.type === 'terminal') {
      return event.status === 'error' || Number(event.exitCode) > 0
    }
    if (event.type === 'tool_group') {
      return (event.calls || []).some((call: ToolCallItem) => call.status === 'error')
    }
    return false
  })
}

const hasWritableContext = computed(() => ['markdown', 'latex'].includes(props.contextType || ''))
const isAgentMode = computed(
  () => aiSettingsStore.executionMode === 'agent' || aiSettingsStore.planMode
)
const shouldUseAgentActions = computed(() => isAgentMode.value && props.contextType === 'global')

const getMessagePrimaryActions = (message: MessageItem): MessageActionItem[] => {
  if (message.role === 'user') return toActions(['copy', 'editResend', 'delete'])

  const contextType = props.contextType || 'global'
  if (shouldUseAgentActions.value) {
    const keys: MessageActionType[] = ['copy', 'continue']
    if (hasFailedStep(message)) keys.push('retryFailed')
    keys.push('delete')
    return toActions(keys)
  }

  if (contextType === 'pdf') {
    return toActions(['copy', 'regenerate', 'addToNote', 'delete'])
  }

  if (contextType === 'markdown') {
    return toActions(['copy', 'insertToEditor', 'regenerate', 'delete'])
  }

  if (contextType === 'latex') {
    return toActions(['copy', 'insertToEditor', 'previewDiff', 'delete'])
  }

  return toActions(['copy', 'regenerate', 'delete'])
}

const getMessageMoreActions = (message: MessageItem): MessageActionItem[] => {
  if (message.role === 'user') return []

  const contextType = props.contextType || 'global'
  const keys: MessageActionType[] = []

  if (shouldUseAgentActions.value) {
    if (hasTraceEvents(message)) keys.push('viewTrace')
    keys.push('export', 'compactUpto', 'compactFrom', 'quote')
    return toActions(keys)
  }

  if (contextType === 'pdf') {
    keys.push('export', 'quote')
    return toActions(keys)
  }

  if (contextType === 'markdown') {
    keys.push('insertAfterSelection', 'export', 'quote')
    return toActions(keys)
  }

  if (contextType === 'latex') {
    keys.push('regenerate', 'compileCheck', 'export', 'quote')
    return toActions(keys)
  }

  keys.push('export', 'quote')
  if (!hasWritableContext.value) keys.push('compactUpto', 'compactFrom')
  return toActions(keys)
}

const getMessageActionState = (message: MessageItem) => ({
  primary: getMessagePrimaryActions(message),
  more: getMessageMoreActions(message),
  usage: getMessageFooterUsage(message)
})

const handleMessageAction = (action: string, message: MessageItem) => {
  const key = action as MessageActionType
  switch (key) {
    case 'copy':
      void handleCopy(getMessagePlainText(message))
      break
    case 'regenerate':
      emit('regenerate', message)
      break
    case 'delete':
      emit('delete', message)
      break
    case 'export':
      void handleExport(message)
      break
    case 'compactFrom':
      emit('compactFrom', message)
      break
    case 'compactUpto':
      emit('compactUpto', message)
      break
    default:
      emit('messageAction', key, message)
      break
  }
}

const formatDuration = (ms: number): string => {
  if (!ms) return ''
  const s = Math.floor(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const rs = s % 60
  return `${m}分${rs}s`
}

const clampMessageHeight = (height: number): number =>
  Math.max(MESSAGE_MIN_ESTIMATED_HEIGHT, Math.min(MESSAGE_MAX_ESTIMATED_HEIGHT, height))

const formatTime = (time?: string): string => {
  if (!time) return ''
  const date = new Date(time)
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const timeStr = `${hours}:${minutes}`
  if (isToday) return timeStr
  const month = date.getMonth() + 1
  const day = date.getDate()
  return `${month}/${day} ${timeStr}`
}

const getTerminalOutput = (seg: Segment): string => {
  const result = parseToolResult(seg)
  if (typeof result?.output === 'string') return result.output
  if (typeof result?.stdout === 'string') return result.stdout
  const output = seg.output || seg.stdout || ''
  try {
    const parsed = JSON.parse(output)
    if (parsed && typeof parsed === 'object' && ('stdout' in parsed || 'stderr' in parsed)) {
      return String(parsed.output || parsed.stdout || '')
    }
  } catch {}
  return output
}

const getTerminalStderr = (seg: Segment): string => {
  if (seg.stderr) return seg.stderr
  const result = parseToolResult(seg)
  if (typeof result?.stderr === 'string') return result.stderr
  if (typeof result?.error === 'string') return result.error
  const output = seg.output || seg.stdout || ''
  try {
    const parsed = JSON.parse(output)
    if (parsed && typeof parsed === 'object' && ('stdout' in parsed || 'stderr' in parsed)) {
      return String(parsed.stderr || parsed.error || '')
    }
  } catch {}
  return ''
}

const getTerminalTitle = (seg: Segment): string => {
  if (seg.description?.trim()) return truncate(seg.description.trim(), 80)
  const command = String(seg.command || '')
    .replace(/\s+/g, ' ')
    .trim()
  return command ? `终端命令：${truncate(command, 72)}` : '终端命令'
}

const getTerminalCommand = (seg: Segment): string => {
  const result = parseToolResult(seg)
  return String(seg.command || seg.arguments?.command || result?.command || '').trim()
}

const getTerminalWorkdir = (seg: Segment): string => {
  const result = parseToolResult(seg)
  return String(seg.workdir || seg.arguments?.workdir || result?.workdir || '').trim()
}

const getTerminalExitCode = (seg: Segment): number | null => {
  if (typeof seg.exitCode === 'number') return seg.exitCode
  const result = parseToolResult(seg)
  if (typeof result?.exitCode === 'number') return result.exitCode
  return null
}

const isTerminalPending = (seg: Segment): boolean => String(seg.status || '') === 'pending'

const getTerminalDuration = (seg: Segment): number => {
  const value = Number(seg.duration)
  return Number.isFinite(value) ? value : 0
}

const getTerminalCommandPreview = (seg: Segment): string => {
  const command = getTerminalCommand(seg).replace(/\s+/g, ' ').trim()
  return truncate(command, 96)
}

const isStandalonePreviewTool = (tc: ToolCallItem): boolean => isStandalonePreviewToolName(tc?.name)

const normalizeToolName = (name: unknown): string => String(name || '').trim()

const isStandalonePreviewToolName = (name: unknown): boolean => {
  const value = normalizeToolName(name)
  return value === 'file_preview'
}

const shouldShowStandalonePreviewTool = (tc: ToolCallItem): boolean =>
  !isStandalonePreviewTool(tc) || aiSettingsStore.planMode

const getStandalonePreviewToolCalls = (source: { calls?: ToolCallItem[] }): ToolCallItem[] => {
  return getVisibleToolCalls(source).filter((call) => isStandalonePreviewTool(call))
}

const getGroupedToolCalls = (source: { calls?: ToolCallItem[] }): ToolCallItem[] => {
  return getVisibleToolCalls(source)
}

const getToolGroupKey = (source: { id?: string; call?: ToolCallItem; calls?: ToolCallItem[] }) => {
  const rawId = String(source.id || source.call?.id || '').trim()
  if (!rawId) return 'default'
  return rawId.replace(/-preview-[^-]+$/, '-group')
}

const shouldShowThinkingEvent = (msg: MessageItem, seg: Segment): boolean => {
  if (!String(seg?.thinkingContent || '').trim()) return false
  return msg.role === 'assistant'
}

const getToolSegmentStatusCalls = (seg: Segment): ToolCallItem[] => {
  const groupedCalls = getGroupedToolCalls(seg)
  if (groupedCalls.length) return groupedCalls
  return getStandalonePreviewToolCalls(seg)
}

const getToolSegmentStatusText = (seg: Segment): string => {
  const calls = getToolSegmentStatusCalls(seg)
  if (!calls.length) return '等待执行'
  if (calls.some((call) => call.status === 'ask_required')) return '等待选择'
  if (calls.some((call) => call.status === 'approval_required')) return '等待确认'
  if (calls.some((call) => call.status === 'error')) return '失败'
  if (calls.some((call) => call.status === 'rejected')) return '已拒绝'
  if (calls.every((call) => isToolSettled(call))) return '完成'
  return '执行中'
}

const isToolSegmentRunning = (seg: Segment): boolean => {
  return getToolSegmentStatusCalls(seg).some((call) => isToolRunning(call))
}

const getLastVisibleToolCall = (seg: Segment): ToolCallItem | undefined => {
  const calls = getGroupedToolCalls(seg)
  return calls[calls.length - 1]
}

const resolveToolIcon = (tool?: ToolCallItem | string): string => {
  const normalizeRawIcon = (value: string): string => {
    const iconName = value.includes(':') ? value.split(':').pop() || value : value
    const normalized = iconName.replace(/-line$/, '')
    const aliases: Record<string, string> = {
      'folder-tree': 'folder-3',
      tree: 'folder-3',
      project: 'folder-3',
      read: 'file-text',
      write: 'edit',
      search: 'search',
      terminal: 'terminal-box'
    }
    const resolved = aliases[normalized] || normalized
    return `ri:${resolved.endsWith('-line') ? resolved : `${resolved}-line`}`
  }

  if (typeof tool === 'string') {
    const value = tool.trim()
    if (!value) return 'ri:tools-line'
    return normalizeRawIcon(value)
  }

  const rawIcon = String(tool?.icon || '').trim()
  if (rawIcon) {
    return normalizeRawIcon(rawIcon)
  }

  const name = String(tool?.name || '').toLowerCase()
  const category = String(tool?.category || '').toLowerCase()
  const label = String(tool?.label || '').toLowerCase()
  const haystack = `${name} ${category} ${label}`

  if (isTaskToolName(name) || /agent|子\s*agent/.test(haystack)) return 'ri:robot-2-line'
  if (/terminal|shell|command|exec|命令|终端/.test(haystack)) return 'ri:terminal-box-line'
  if (/search|grep|glob|match|find|查询|搜索/.test(haystack)) return 'ri:search-line'
  if (/write|edit|multi_edit|patch|replace|apply|save|create|写入|编辑|修改/.test(haystack)) {
    return 'ri:edit-line'
  }
  if (/read|cat|view|fetch|读取|查看/.test(haystack)) return 'ri:file-text-line'
  if (/list|tree|dir|folder|directory|目录|项目树|列出/.test(haystack)) return 'ri:folder-3-line'
  if (/stat|info|metadata|路径/.test(haystack)) return 'ri:file-info-line'
  if (/ask|question|询问/.test(haystack)) return 'ri:question-answer-line'
  if (/web|http|network|网络/.test(haystack)) return 'ri:global-line'

  return 'ri:tools-line'
}

const getToolSegmentIcon = (seg: Segment): string => {
  return resolveToolIcon(getLastVisibleToolCall(seg) || 'tools')
}

const getToolSegmentTitle = (seg: Segment): string => {
  const calls = getGroupedToolCalls(seg)
  const count = calls.length
  if (!count) return '工具调用'

  const lastCall = calls[count - 1]
  if (isTerminalToolCall(lastCall)) {
    const terminalCount = calls.filter((call) => isTerminalToolCall(call)).length
    const allDone = calls
      .filter((call) => isTerminalToolCall(call))
      .every((call) => isToolSettled(call))
    return `${allDone ? '已运行' : '正在运行'} ${terminalCount} 条命令`
  }

  return count > 1 ? `${getToolSummary(lastCall)} 等 ${count} 项` : getToolSummary(lastCall)
}

const getSegmentToggleStatus = (expanded?: boolean): string => {
  return expanded ? '已展开' : '已收起'
}

const getToolGroupStateKey = (messageId: string, seg: Segment): string => {
  return `${messageId}:${String(seg?.id || seg?._id || 'tool-group')}`
}

const getToolItemStateKey = (messageId: string, tc: ToolCallItem): string => {
  return `${messageId}:${String(tc?.id || 'tool-call')}`
}

const getThinkingStateKey = (messageId: string, seg: Segment): string => {
  return `${messageId}:${String(seg?.id || seg?._id || 'thinking')}`
}

const getAgentStateKey = (messageId: string, seg: Segment): string => {
  return `${messageId}:${String(seg?.id || seg?._id || seg?.agentName || 'agent')}`
}

const shouldDefaultExpandTimeline = (messageId: string): boolean => {
  const recentIds = recentTimelineExpandedMessageIds.value
  return !recentIds || recentIds.has(messageId)
}

const isCurrentThinkingSegment = (message: MessageItem, seg: Segment): boolean => {
  if (message.id !== props.streamingId) return false
  const events = getResolvedDisplayEvents(message)
  const lastThinking = [...events].reverse().find((event) => event.type === 'thinking')
  return Boolean(lastThinking && lastThinking.id === seg.id)
}

const isThinkingExpanded = (messageId: string, seg: Segment): boolean => {
  const key = getThinkingStateKey(messageId, seg)
  if (!(key in thinkingExpandedState)) {
    thinkingExpandedState[key] =
      seg?.showThinking !== false && shouldDefaultExpandTimeline(messageId)
  }
  return Boolean(thinkingExpandedState[key])
}

const toggleThinkingExpanded = (messageId: string, seg: Segment) => {
  const key = getThinkingStateKey(messageId, seg)
  userTouchedTimelineState.add(key)
  thinkingExpandedState[key] = !isThinkingExpanded(messageId, seg)
}

const isAgentExpanded = (messageId: string, seg: Segment): boolean => {
  const key = getAgentStateKey(messageId, seg)
  if (!(key in agentExpandedState)) {
    agentExpandedState[key] =
      Boolean(seg?.showAgentDetail) && shouldDefaultExpandTimeline(messageId)
  }
  return Boolean(agentExpandedState[key])
}

const toggleAgentExpanded = (messageId: string, seg: Segment) => {
  const key = getAgentStateKey(messageId, seg)
  userTouchedTimelineState.add(key)
  agentExpandedState[key] = !isAgentExpanded(messageId, seg)
}

const getThinkingTitle = (message: MessageItem, seg: Segment): string => {
  if (isCurrentThinkingSegment(message, seg)) return '思考中'
  return '思考过程'
}

const getThinkingStatus = (message: MessageItem, seg: Segment): string => {
  if (isCurrentThinkingSegment(message, seg)) return '生成中'
  return getSegmentToggleStatus(isThinkingExpanded(message.id, seg))
}

const isToolGroupExpanded = (messageId: string, seg: Segment): boolean => {
  const key = getToolGroupStateKey(messageId, seg)
  if (!(key in toolGroupExpandedState)) {
    toolGroupExpandedState[key] =
      seg?.showToolCalls !== false && shouldDefaultExpandTimeline(messageId)
  }
  return Boolean(toolGroupExpandedState[key])
}

const toggleToolGroupExpanded = (messageId: string, seg: Segment) => {
  const key = getToolGroupStateKey(messageId, seg)
  userTouchedTimelineState.add(key)
  toolGroupExpandedState[key] = !isToolGroupExpanded(messageId, seg)
}

const isToolExpanded = (messageId: string, tc: ToolCallItem): boolean => {
  const key = getToolItemStateKey(messageId, tc)
  if (!(key in toolItemExpandedState)) {
    toolItemExpandedState[key] = Boolean(tc?._expanded)
  }
  return Boolean(toolItemExpandedState[key])
}

const toggleToolExpanded = (messageId: string, tc: ToolCallItem) => {
  const key = getToolItemStateKey(messageId, tc)
  userTouchedTimelineState.add(key)
  toolItemExpandedState[key] = !isToolExpanded(messageId, tc)
}

const collapseTimelineStateByPrefix = (messageId: string) => {
  const prefix = `${messageId}:`
  for (const state of [
    agentExpandedState,
    thinkingExpandedState,
    toolGroupExpandedState,
    toolItemExpandedState
  ]) {
    for (const key of Object.keys(state)) {
      if (key.startsWith(prefix)) state[key] = false
    }
  }
  for (const key of Array.from(userTouchedTimelineState)) {
    if (key.startsWith(prefix)) userTouchedTimelineState.delete(key)
  }
}

const collapseMessageTimeline = (messageId: string) => {
  const message = props.messages.find((item) => item.id === messageId)
  collapseTimelineStateByPrefix(messageId)
  if (!message) return

  for (const seg of getResolvedDisplayEvents(message)) {
    if (seg.type === 'thinking') {
      thinkingExpandedState[getThinkingStateKey(messageId, seg)] = false
      continue
    }
    if (seg.type === 'tool_group') {
      toolGroupExpandedState[getToolGroupStateKey(messageId, seg)] = false
      for (const call of getGroupedToolCalls(seg)) {
        toolItemExpandedState[getToolItemStateKey(messageId, call)] = false
      }
      continue
    }
    if (seg.type === 'agent') {
      agentExpandedState[getAgentStateKey(messageId, seg)] = false
    }
  }
}

const getToolTimelineStatus = (messageId: string, seg: Segment): string => {
  const status = getToolSegmentStatusText(seg)
  if (status === '完成') return getSegmentToggleStatus(isToolGroupExpanded(messageId, seg))
  return status
}

const getSegmentDotColor = (
  seg: Segment
): 'blue' | 'yellow' | 'orange' | 'green' | 'red' | 'gray' => {
  if (seg.type === 'reply') return 'yellow'
  if (seg.type === 'thinking') return 'blue'
  if (seg.type === 'terminal') {
    if (seg.status === 'error' || seg.status === 'rejected') return 'red'
    return 'orange'
  }
  if (seg.type === 'tool_group') {
    const status = getToolSegmentStatusText(seg)
    if (status === '失败' || status === '已拒绝') return 'red'
    return 'orange'
  }
  if (seg.type === 'tool_preview') {
    const status = getToolStatusText(seg.call)
    if (status === '失败' || status === '已拒绝') return 'red'
    return 'orange'
  }
  if (seg.type === 'agent') return 'orange'
  return 'gray'
}

const getStreamHealthText = () => {
  const health = props.streamHealth
  if (!health) return ''
  if (health.message) return health.message
  if (health.status === 'recovering') return '正在补拉当前运行结果...'
  if (health.status === 'recovered') return '已补拉到最新运行结果'
  return `已 ${health.idleSeconds || 0}s 没有收到新内容`
}

const hasTerminalResult = (seg: Segment): boolean => {
  return Boolean(getTerminalOutput(seg) || getTerminalStderr(seg))
}

const shouldShowMessageBubble = (msg: MessageItem): boolean => {
  if (msg.role !== 'assistant') return true
  if (getResolvedDisplayEvents(msg).some((segment) => segment.type === 'reply')) return false
  if (msg.content) return true
  if (msg.id === props.streamingId) return true
  return Boolean(msg.toolCalls?.length)
}

const handleExport = async (msg: MessageItem) => {
  if (!msg.content && !getMessageEvents(msg).length) return
  try {
    const content = String(msg.content || '')
    const now = new Date()
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`
    const title =
      (props.conversationTitle ||
        content
          .slice(0, 50)
          .replace(/[\n\r]/g, ' ')
          .trim()) + `-${dateStr}`
    await exportAiMessageMarkdown({
      title,
      message: { ...msg },
      contextType: props.contextType
    })
    window.api?.openDownloadWindow()
    ElMessage.success('已导出 Markdown')
  } catch (error) {
    console.error('导出失败:', error)
    ElMessage.error('导出失败')
  }
}

const handleCopy = async (text: string) => {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error('复制失败')
  }
}

const getVisibleToolCalls = (source: { calls?: ToolCallItem[] }): ToolCallItem[] => {
  const calls = Array.isArray(source.calls) ? source.calls : []
  return calls.filter(
    (call) =>
      !isInternalTimelineTool(call?.name) &&
      call?.name !== 'ask' &&
      shouldShowStandalonePreviewTool(call)
  )
}

const getAskQuestionCount = (tc: ToolCallItem): number =>
  Array.isArray(tc.questions) ? tc.questions.length : 0

const getAskAnswers = (tc: ToolCallItem): ToolAskAnswer[] =>
  Array.isArray(tc.answers) ? tc.answers : []

const isAskAnswered = (tc: ToolCallItem): boolean => getAskAnswers(tc).length > 0

const getNestedToolCalls = (tc: ToolCallItem): ToolCallItem[] =>
  Array.isArray(tc.subCalls)
    ? tc.subCalls.filter(
        (call) =>
          !isInternalTimelineTool(call?.name) &&
          call?.name !== 'ask' &&
          shouldShowStandalonePreviewTool(call)
      )
    : []

const isTaskToolCall = (tc: ToolCallItem): boolean => isTaskToolName(normalizeToolName(tc?.name))

const shouldShowNestedPanel = (tc: ToolCallItem): boolean =>
  getNestedToolCalls(tc).length > 0 || (isTaskToolCall(tc) && !getTaskAutoSelectionPanel(tc))

const getTaskAgentResult = (tc: ToolCallItem): string => {
  const result = parseToolResult(tc)
  return String(tc.agentResult || result?.answer || '').trim()
}

const getTaskJobText = (tc: ToolCallItem): string => {
  const result = parseToolResult(tc)
  const jobId = String(tc.jobId || result?.jobId || '').trim()
  if (!jobId) return ''
  const status = String(result?.status || tc.status || '').trim()
  const statusText =
    status === 'running'
      ? '运行中'
      : status === 'failed' || status === 'error'
        ? '失败'
        : status === 'done'
          ? '已完成'
          : status || '已创建'
  return `${jobId} · ${statusText}`
}

const getNestedPanelTitle = (tc: ToolCallItem): string => {
  const count = getNestedToolCalls(tc).length
  if (isTaskToolCall(tc)) {
    if (count > 0) return `子 Agent 轨迹 · ${count} 个子调用`
    const detailCount = Array.isArray(tc.toolCallsDetail) ? tc.toolCallsDetail.length : 0
    if (detailCount > 0) return `子 Agent 轨迹 · ${detailCount} 个工具明细`
    const messageCount = Array.isArray(tc.agentMessages) ? tc.agentMessages.length : 0
    if (messageCount > 0) return `子 Agent 轨迹 · ${messageCount} 条消息`
    return '子 Agent 轨迹'
  }
  return `子工具轨迹 · ${count}`
}

const formatTaskTokenUsage = (tc: ToolCallItem): string => {
  const usage = tc.tokenUsage || {}
  const total = Number(usage.total_tokens || usage.totalTokens || 0)
  if (!Number.isFinite(total) || total <= 0) return ''
  const prompt = Number(usage.prompt_tokens || usage.promptTokens || 0)
  const completion = Number(usage.completion_tokens || usage.completionTokens || 0)
  const parts = [`${total} tokens`]
  if (prompt > 0 || completion > 0) {
    parts.push(`输入 ${prompt || 0}`)
    parts.push(`输出 ${completion || 0}`)
  }
  return parts.join(' · ')
}

const getTaskAgentMeta = (tc: ToolCallItem): string => {
  const parts: string[] = []
  const jobText = getTaskJobText(tc)
  const tokenText = formatTaskTokenUsage(tc)
  const totalTime = Number(tc.totalTime || 0)
  if (jobText) parts.push(jobText)
  if (Number.isFinite(totalTime) && totalTime > 0) parts.push(formatDuration(totalTime * 1000))
  if (tokenText) parts.push(tokenText)
  return parts.join(' · ')
}

const isToolSettled = (tc: ToolCallItem): boolean => {
  return Boolean(
    tc.result !== undefined ||
    tc.status === 'approval_required' ||
    tc.status === 'ask_required' ||
    tc.status === 'rejected' ||
    tc.status === 'done' ||
    tc.status === 'error' ||
    tc.status === 'stopped'
  )
}

const isToolRunning = (tc: ToolCallItem): boolean => {
  return !isToolSettled(tc) && (tc.status === undefined || tc.status === 'running')
}

const getToolStatusText = (tc: ToolCallItem): string => {
  if (tc.approvalRemembered) return '已记住'
  if (tc.status === 'ask_required') return '待选择'
  if (isAskAnswered(tc)) return '已选择'
  if (tc.status === 'approval_required') return '待确认'
  if (tc.status === 'rejected') return '已拒绝'
  if (tc.status === 'error') return '失败'
  if (tc.status === 'stopped') return '已停止'
  if (tc.status === 'done' || tc.result !== undefined) return '完成'
  return '执行中'
}

const getToolStatusIcon = (tc: ToolCallItem): string => {
  if (tc.status === 'ask_required') return 'ri:question-answer-line'
  if (tc.status === 'approval_required') return 'ri:question-line'
  if (tc.status === 'rejected') return 'ri:close-line'
  if (tc.status === 'error') return 'ri:error-warning-line'
  if (tc.status === 'stopped') return 'ri:stop-circle-line'
  return 'ri:check-line'
}

const getToolStatusClass = (tc: ToolCallItem): string => {
  if (tc.status === 'ask_required') return 'is-waiting'
  if (tc.status === 'approval_required') return 'is-waiting'
  if (tc.status === 'rejected') return 'is-rejected'
  if (tc.status === 'error') return 'is-error'
  if (tc.status === 'stopped') return 'is-rejected'
  return 'is-done'
}

const useCompactToolStatus = (tc: ToolCallItem): boolean => {
  return (
    isQuietTool(tc) && (tc.status === 'done' || tc.status === 'error' || tc.result !== undefined)
  )
}

const parseToolResult = (tc: ToolCallItem): Record<string, any> | null => {
  if (!tc.result) return null
  try {
    const parsed = JSON.parse(tc.result)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

const getToolTargetPath = (tc: ToolCallItem): string => {
  const result = parseToolResult(tc)
  return String(
    result?.path || tc.previewChange?.path || tc.arguments?.path || tc.arguments?.workdir || ''
  ).trim()
}

const getToolAbsolutePath = (tc: ToolCallItem): string => {
  const result = parseToolResult(tc)
  return String(result?.absolutePath || tc.previewChange?.absolutePath || '').trim()
}

const getToolResultError = (tc: ToolCallItem): string => {
  const result = parseToolResult(tc)
  return String(result?.error || result?.msg || '').trim()
}

const getReadableContent = (tc: ToolCallItem): string => {
  const result = parseToolResult(tc)
  return typeof result?.content === 'string' ? result.content : ''
}

const getToolInlineDiffData = (tc: ToolCallItem): Record<string, any> | null => {
  const preview = tc.previewChange
  if (preview && typeof preview === 'object' && typeof preview.diff === 'string') {
    return preview
  }

  const result = parseToolResult(tc)
  if (result && typeof result === 'object' && typeof result.diff === 'string') {
    return result
  }

  return null
}

const getToolPreviewChange = (tc: ToolCallItem): Record<string, any> | null => {
  const preview = getToolInlineDiffData(tc)
  if (!preview || typeof preview !== 'object' || typeof preview.diff !== 'string') return null
  return preview
}

const hasInlineToolDiff = (tc: ToolCallItem): boolean => Boolean(getToolPreviewChange(tc))

const canExpandTool = (tc: ToolCallItem): boolean => {
  return Boolean(
    isTerminalToolCall(tc) ||
    isTaskToolCall(tc) ||
    tc.result ||
    getToolPreviewChange(tc) ||
    tc.previewError ||
    getNestedToolCalls(tc).length
  )
}

const quietToolNames = new Set([
  'read_file',
  'file_stat',
  'ls',
  'file_search',
  'project_tree',
  'glob',
  'grep',
  'project_search'
])

const isQuietToolName = (name: unknown): boolean => quietToolNames.has(normalizeToolName(name))

const isQuietTool = (tc: ToolCallItem): boolean => {
  if (
    tc.status === 'approval_required' ||
    tc.status === 'ask_required' ||
    tc.status === 'rejected'
  ) {
    return false
  }
  if (hasInlineToolDiff(tc) || tc.previewError) return false
  const name = normalizeToolName(tc.name)
  if (name === 'ask' || isTaskToolName(name)) return false
  if (isTerminalFamilyToolCall(tc)) return false
  return isQuietToolName(name)
}

const getToolPreviewDiffLines = (tc: ToolCallItem): string[] => {
  const diff = String(getToolPreviewChange(tc)?.diff || '')
  return diff ? diff.split(/\r?\n/) : []
}

const getDiffLineClass = (line: string): string => {
  if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('@@')) return 'meta'
  if (line.startsWith('+')) return 'add'
  if (line.startsWith('-')) return 'remove'
  return 'context'
}

const getToolPreviewMeta = (tc: ToolCallItem): string => {
  const preview = getToolPreviewChange(tc)
  if (!preview) return ''
  const parts: string[] = []
  const editsApplied = Number(preview.editsApplied)
  const replacements = Number(preview.replacements)
  const bytesBefore = Number(preview.bytesBefore)
  const bytesAfter = Number(preview.bytesAfter)
  if (Number.isFinite(editsApplied) && editsApplied > 0) parts.push(`${editsApplied} 步`)
  if (Number.isFinite(replacements) && replacements > 0) parts.push(`${replacements} 处`)
  if (Number.isFinite(bytesBefore) && Number.isFinite(bytesAfter)) {
    parts.push(`${bytesBefore} → ${bytesAfter} bytes`)
  }
  return parts.join(' · ')
}

const getFileEditActionText = (tc: ToolCallItem): string => {
  const edits = Array.isArray(tc.arguments?.edits) ? tc.arguments.edits : []
  if (edits.length) {
    return `${edits.length} 步编辑`
  }
  const oldText = String(tc.arguments?.oldText || '').trim()
  const newText = String(tc.arguments?.newText || '').trim()
  if (!oldText && !newText) return ''
  const shortOld = truncate(oldText.replace(/\s+/g, ' '), 24)
  const shortNew = truncate(newText.replace(/\s+/g, ' '), 24)
  if (!shortOld) return `写入 ${shortNew}`
  return `${shortOld} → ${shortNew}`
}

const getFileEditStatusMeta = (tc: ToolCallItem): string => {
  const result = parseToolResult(tc)
  const error = getToolResultError(tc)
  if (tc.status === 'approval_required') return '等待确认后写入'
  if (tc.status === 'rejected') return '已拒绝，未修改文件'
  if (tc.status === 'error' || result?.ok === false) {
    if (/oldText|原始文本|not found|未找到|找不到/i.test(error)) return '未找到原始文本，未修改文件'
    if (/readonly|只读|plan|计划/i.test(error)) return '计划模式拦截，未修改文件'
    if (/permission|权限|forbidden|disabled|关闭/i.test(error)) return '权限拦截，未修改文件'
    return error ? `失败：${truncate(error, 36)}` : '编辑失败，未修改文件'
  }
  if (tc.status === 'done' || tc.result !== undefined) {
    const replacements = Number(result?.replacements ?? result?.count)
    if (Number.isFinite(replacements) && replacements > 0) return `已修改 ${replacements} 处`
    return '已修改文件'
  }
  return ''
}

const getToolSummary = (tc: ToolCallItem): string => {
  const path = getToolTargetPath(tc)
  const name = normalizeToolName(tc.name)
  if (isTerminalToolCall(tc)) {
    const command = getTerminalCommandPreview(tc)
    return command ? `运行命令 ${command}` : '运行命令'
  }
  if (name === 'ask') {
    const count = getAskQuestionCount(tc)
    return count ? `询问用户 · ${count} 个问题` : '询问用户'
  }
  if (isTaskToolName(name)) {
    const description = String(tc.arguments?.description || tc.label || '').trim()
    return description ? `子 Agent：${description}` : '子 Agent'
  }
  if (name === 'write_file') {
    return path ? `写入文件 ${path}` : '写入文件'
  }
  if (name === 'read_file') {
    return path ? `读取文件 ${path}` : '读取文件'
  }
  if (name === 'multi_edit') {
    const action = getFileEditActionText(tc)
    const target = path ? `多步编辑 ${path}` : '多步编辑文件'
    return action ? `${target}：${action}` : target
  }
  if (name === 'edit_file') {
    const action = getFileEditActionText(tc)
    const target = path ? `编辑文件 ${path}` : '编辑文件'
    return action ? `${target}：${action}` : target
  }
  if (name === 'file_preview') {
    return path ? `预览变更 ${path}` : '预览变更'
  }
  if (name === 'ls') {
    return path ? `列出目录 ${path}` : '列出目录'
  }
  if (name === 'project_tree') {
    return path ? `读取项目树 ${path}` : '读取项目树'
  }
  if (name === 'project_search') {
    const query = String(tc.arguments?.query || '').trim()
    return query ? `项目搜索 ${query}` : '项目搜索'
  }
  if (name === 'file_search') {
    const query = String(tc.arguments?.query || '').trim()
    return query ? `搜索 ${query}` : '搜索文件'
  }
  if (name === 'file_stat') return path ? `查看路径 ${path}` : '查看路径'
  return tc.label || tc.name
}

const getToolMeta = (tc: ToolCallItem): string => {
  if (isTerminalToolCall(tc)) {
    const exitCode = getTerminalExitCode(tc)
    const duration = getTerminalDuration(tc)
    const parts: string[] = []
    if (exitCode != null) parts.push(`exit ${exitCode}`)
    if (duration) parts.push(`${duration.toFixed(duration < 10 ? 1 : 0)}s`)
    return parts.join(' · ')
  }
  const result = parseToolResult(tc)
  const parts: string[] = []
  const previewMeta = getToolPreviewMeta(tc)
  if (previewMeta && !parts.includes(previewMeta)) parts.push(previewMeta)
  if (typeof tc.durationMs === 'number' && Number.isFinite(tc.durationMs)) {
    const seconds = tc.durationMs / 1000
    parts.push(seconds < 1 ? `${Math.round(tc.durationMs)}ms` : `${seconds.toFixed(seconds < 10 ? 1 : 0)}s`)
  }
  if (typeof tc.retryCount === 'number' && tc.retryCount > 0) parts.push(`重试 ${tc.retryCount} 次`)
  if (tc.timedOut === true) parts.push('超时')
  if (tc.name === 'edit_file' || tc.name === 'multi_edit') {
    const fileEditMeta = getFileEditStatusMeta(tc)
    if (fileEditMeta) parts.push(fileEditMeta)
  }
  if (typeof result?.editsApplied === 'number') parts.push(`${result.editsApplied} 步`)
  if (typeof result?.bytes === 'number') parts.push(`${result.bytes} bytes`)
  if (typeof result?.size === 'number') parts.push(`${result.size} bytes`)
  if (typeof result?.totalLines === 'number') parts.push(`${result.totalLines} 行`)
  if (Array.isArray(result?.entries)) parts.push(`${result.entries.length} 项`)
  if (Array.isArray(result?.matches)) parts.push(`${result.matches.length} 条匹配`)
  if ((tc.status === 'error' || result?.ok === false) && isQuietToolName(tc.name)) {
    const error = getToolResultError(tc)
    if (error) parts.push(`失败：${truncate(error, 36)}`)
  }
  if (getNestedToolCalls(tc).length) parts.push(`${getNestedToolCalls(tc).length} 个子调用`)
  const autoSelectionPanel = getTaskAutoSelectionPanel(tc)
  if (autoSelectionPanel) parts.push(autoSelectionPanel.failureLabel)
  if (tc.readOnly === true) parts.push('只读')
  if (tc.readOnly === false) parts.push('写入')
  if (result?.mode) parts.push(String(result.mode))
  return parts.join(' · ')
}

const handleOpenToolPath = async (tc: ToolCallItem) => {
  const path = getToolAbsolutePath(tc)
  if (!path) return
  const ok = await window.api?.agentOpenPath?.(path)
  if (!ok) ElMessage.warning('文件不存在或无法打开')
}

const handleOpenToolFolder = async (tc: ToolCallItem) => {
  const path = getToolAbsolutePath(tc)
  if (!path) return
  const ok = await window.api?.openDownloadFolder?.(path)
  if (!ok) ElMessage.warning('目录不存在或无法打开')
}

const toolRenderHelpers = computed<ToolRenderHelpers>(() => ({
  resolveToolIcon,
  getToolSummary,
  getToolMeta,
  isToolSettled,
  isToolRunning,
  getToolStatusClass,
  getToolStatusIcon,
  getToolStatusText,
  useCompactToolStatus,
  canExpandTool,
  isQuietTool,
  isTerminalToolCall,
  isTaskToolCall,
  shouldShowNestedPanel,
  getNestedToolCalls,
  getNestedPanelTitle,
  getTaskAgentMeta,
  getTaskAgentResult,
  getTaskAutoSelectionPanel,
  getToolAbsolutePath,
  getToolTargetPath,
  getReadableContent,
  getToolPreviewChange,
  getToolPreviewDiffLines,
  getDiffLineClass,
  getToolPreviewMeta,
  getTerminalCommand,
  getTerminalCommandPreview,
  getTerminalExitCode,
  getTerminalOutput,
  getTerminalStderr,
  getTerminalWorkdir,
  hasTerminalResult,
  isTerminalPending,
  getMarkdownContent
}))

const truncate = (text: string, max: number): string => {
  if (!text) return ''
  return text.length > max ? text.slice(0, max) + '…' : text
}

const getScrollWrap = () => {
  return (scrollbarRef.value?.wrapRef || scrollbarRef.value?.$refs?.wrapRef) as
    | HTMLElement
    | undefined
}

const updateVirtualViewport = () => {
  const wrap = getScrollWrap()
  if (!wrap) return
  virtualScrollTop.value = wrap.scrollTop
  virtualClientHeight.value = wrap.clientHeight
}

const isNearBottom = (wrap: HTMLElement) => {
  return wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight <= BOTTOM_STICK_THRESHOLD
}

const handleScrollbarScroll = () => {
  const updateStickState = () => {
    const wrap = getScrollWrap()
    if (!wrap) return
    virtualScrollTop.value = wrap.scrollTop
    virtualClientHeight.value = wrap.clientHeight
    const nextStickToBottom = isNearBottom(wrap)
    if (stickToBottom.value !== nextStickToBottom) {
      stickToBottom.value = nextStickToBottom
    }
  }

  updateStickState()
  if (scrollTrackRafId != null) cancelAnimationFrame(scrollTrackRafId)
  scrollTrackRafId = requestAnimationFrame(() => {
    scrollTrackRafId = null
    updateVirtualViewport()
    updateStickState()
  })
}

const scheduleScrollbarUpdate = () => {
  if (updateRafId) cancelAnimationFrame(updateRafId)
  updateRafId = requestAnimationFrame(() => {
    scrollbarRef.value?.update?.()
    updateRafId = null
  })
}

const scheduleStickToBottom = (force = false) => {
  if (!force && !stickToBottom.value) return
  const wrap = getScrollWrap()
  if (!wrap) return
  if (scrollRafId) cancelAnimationFrame(scrollRafId)
  scrollRafId = requestAnimationFrame(() => {
    scheduleScrollbarUpdate()
    wrap.scrollTop = wrap.scrollHeight
    stickToBottom.value = true
    updateVirtualViewport()
    scrollRafId = null
  })
}

const scrollToBottom = (force = false) => {
  const shouldScroll = force || stickToBottom.value
  nextTick(() => {
    scheduleScrollbarUpdate()
    const wrap = getScrollWrap()
    if (!wrap) return
    if (!shouldScroll) {
      stickToBottom.value = isNearBottom(wrap)
      updateVirtualViewport()
      return
    }
    scheduleStickToBottom(force)
  })
}

const refreshContentResizeObserver = () => {
  if (typeof ResizeObserver === 'undefined') return
  const wrap = getScrollWrap()
  if (!wrap) return
  if (!contentResizeObserver) {
    contentResizeObserver = new ResizeObserver(() => {
      scheduleScrollbarUpdate()
      scheduleStickToBottom()
      updateVirtualViewport()
      refreshUserMessageOverflowState()
    })
  }

  const scrollView = wrap.querySelector('.ai-message-scroll-view')
  if (observedScrollView !== scrollView) {
    if (observedScrollView) contentResizeObserver.unobserve(observedScrollView)
    observedScrollView = scrollView
    if (observedScrollView) contentResizeObserver.observe(observedScrollView)
  }

  const messageItems = wrap.querySelectorAll('.message-item')
  const lastMessage = messageItems.length ? messageItems[messageItems.length - 1] : null
  if (observedLastMessage !== lastMessage) {
    if (observedLastMessage) contentResizeObserver.unobserve(observedLastMessage)
    observedLastMessage = lastMessage
    if (observedLastMessage) contentResizeObserver.observe(observedLastMessage)
  }
}

const disconnectContentResizeObserver = () => {
  contentResizeObserver?.disconnect()
  contentResizeObserver = null
  observedScrollView = null
  observedLastMessage = null
}

const scrollToMessage = (messageId?: string) => {
  if (!messageId) return
  nextTick(() => {
    scheduleScrollbarUpdate()
    const wrap = getScrollWrap()
    if (!wrap) return
    const targetIndex = props.messages.findIndex((message) => message.id === messageId)
    if (shouldVirtualizeMessages.value && targetIndex >= 0) {
      const estimatedTop = estimatedOffsets.value[targetIndex] || 0
      const nextTop = Math.max(0, estimatedTop - wrap.clientHeight * 0.22)
      wrap.scrollTop = nextTop
      virtualScrollTop.value = nextTop
      virtualClientHeight.value = wrap.clientHeight
      focusedMessageId.value = messageId
    }

    requestAnimationFrame(() => {
      nextTick(() =>
        requestAnimationFrame(() => {
          scheduleScrollbarUpdate()
          const target = Array.from(wrap.querySelectorAll<HTMLElement>('.message-item')).find(
            (el) => el.dataset.messageId === messageId
          )
          if (!target) return

          const targetTop = target.offsetTop
          const top = Math.max(0, targetTop - wrap.clientHeight * 0.22)
          wrap.scrollTo({ top, behavior: 'smooth' })
          focusedMessageId.value = messageId

          if (focusTimer) clearTimeout(focusTimer)
          focusTimer = setTimeout(() => {
            if (focusedMessageId.value === messageId) {
              focusedMessageId.value = ''
            }
            focusTimer = null
          }, 1800)
        })
      )
    })
  })
}

const getAutoScrollEventSignature = (event: MessageEventItem): string => {
  if (event.type === 'reply') {
    return ['reply', event.id, String(event.content || '').length].join(':')
  }

  if (event.type === 'thinking') {
    return [
      'thinking',
      event.id,
      String(event.thinkingContent || '').length,
      event.thinkingTime || ''
    ].join(':')
  }

  if (event.type === 'tool_group') {
    const callSignature = (Array.isArray(event.calls) ? event.calls : [])
      .map((call) =>
        [
          call.id,
          call.name,
          call.status || '',
          call.approvalId || '',
          call.askId || '',
          Array.isArray(call.questions) ? call.questions.length : 0,
          Array.isArray(call.answers) ? call.answers.length : 0,
          Array.isArray(call.subCalls) ? call.subCalls.length : 0,
          String(call.agentResult || '').length,
          String(call.result || '').length,
          Array.isArray(call.agentMessages) ? call.agentMessages.length : 0,
          Number(call.tokenUsage?.total_tokens || 0),
          call.jobId || ''
        ].join(':')
      )
      .join('|')
    return ['tool_group', event.id, callSignature, event.toolDuration || ''].join(':')
  }

  if (event.type === 'tool_preview') {
    return [
      'tool_preview',
      event.id,
      event.call.id,
      event.call.status || '',
      event.call.approvalId || '',
      event.call.askId || '',
      Array.isArray(event.call.questions) ? event.call.questions.length : 0,
      Array.isArray(event.call.answers) ? event.call.answers.length : 0,
      Array.isArray(event.call.subCalls) ? event.call.subCalls.length : 0
    ].join(':')
  }

  if (event.type === 'terminal') {
    return [
      'terminal',
      event.id,
      event.status || '',
      String(event.command || '').length,
      String(event.output || '').length,
      String(event.stdout || '').length,
      String(event.stderr || '').length,
      event.exitCode ?? '',
      event.approvalId || ''
    ].join(':')
  }

  if (event.type === 'agent') {
    return [
      'agent',
      event.id,
      event.agentName || '',
      String(event.result || '').length,
      Array.isArray(event.agentMessages) ? event.agentMessages.length : 0,
      Number(event.tokenUsage?.total_tokens || 0)
    ].join(':')
  }

  const fallback = event as { type?: string; id?: string }
  return `${fallback.type || 'event'}:${fallback.id || ''}`
}

const latestMessageAutoScrollSignature = computed(() => {
  const lastMessage = props.messages[props.messages.length - 1]
  if (!lastMessage) return ''
  const eventSignature = getResolvedDisplayEvents(lastMessage)
    .map((event) => getAutoScrollEventSignature(event))
    .join('|')
  return [
    lastMessage.id,
    String(lastMessage.content || '').length,
    eventSignature,
    lastMessage.id === props.streamingId ? props.streamingChunkCount || 0 : ''
  ].join('::')
})

watch(latestMessageAutoScrollSignature, () => scrollToBottom(), { flush: 'post' })

watch(
  () => [props.messages.length, props.messages[props.messages.length - 1]?.id || ''] as const,
  () =>
    nextTick(() => {
      updateVirtualViewport()
      refreshContentResizeObserver()
      refreshUserMessageOverflowState()
    }),
  { flush: 'post', immediate: true }
)

watch(() => props.messages.map((message) => message.id).join('|'), cleanupMessageCaches, {
  flush: 'post'
})

watch(
  () =>
    props.messages
      .filter((message) => message.role === 'user')
      .map((message) => `${message.id}:${String(message.content || '').length}`)
      .join('|'),
  () => refreshUserMessageOverflowState(),
  { flush: 'post', immediate: true }
)

watch(
  () => props.messages.length,
  () => {
    const recentIds = recentTimelineExpandedMessageIds.value
    if (!recentIds) return
    for (const state of [agentExpandedState, thinkingExpandedState, toolGroupExpandedState]) {
      for (const key of Object.keys(state)) {
        const messageId = key.split(':')[0]
        if (userTouchedTimelineState.has(key)) continue
        if (!recentIds.has(messageId)) state[key] = false
      }
    }
  },
  { flush: 'post' }
)

watch(
  () => props.streamingId,
  (streamingId, previousStreamingId) => {
    if (!previousStreamingId || previousStreamingId === streamingId) return
    nextTick(() => {
      collapseMessageTimeline(previousStreamingId)
      scheduleScrollbarUpdate()
      updateVirtualViewport()
    })
  },
  { flush: 'post' }
)

watch(
  () => props.messages.length,
  () => scrollToBottom(true),
  { flush: 'post' }
)

watch(
  () => props.loading,
  (loading) => {
    if (!loading && props.messages.length > 0) {
      scrollToBottom(true)
    }
  }
)

watch(
  () => [props.focusMessageId, props.messages.length, props.loading] as const,
  ([messageId, , loading]) => {
    if (!messageId || loading) return
    scrollToMessage(messageId)
  },
  { flush: 'post', immediate: true }
)

onUnmounted(() => {
  if (focusTimer) clearTimeout(focusTimer)
  if (updateRafId) cancelAnimationFrame(updateRafId)
  if (scrollRafId) cancelAnimationFrame(scrollRafId)
  if (scrollTrackRafId) cancelAnimationFrame(scrollTrackRafId)
  disconnectContentResizeObserver()
})
</script>

<style scoped lang="scss">
.ai-message-list {
  flex: 1;
  min-height: 0;
  overflow: hidden;

  :deep(.el-scrollbar__wrap) {
    height: 100% !important;
  }

  :deep(.ai-message-scroll-view) {
    min-height: 100%;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
  }

  .messages-loading {
    padding: 24px calc(20px + var(--ai-chat-side-overlay-width, 0px))
      calc(24px + var(--ai-chat-input-safe-height, 0px)) 20px;
    animation: fadeIn 0.3s ease;

    .loading-skeleton {
      display: flex;
      gap: 12px;
      margin-bottom: 24px;
      animation: slideIn 0.4s ease backwards;

      &:nth-child(1) {
        animation-delay: 0s;
      }
      &:nth-child(2) {
        animation-delay: 0.1s;
      }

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
        background: linear-gradient(
          90deg,
          var(--el-fill-color) 25%,
          var(--el-fill-color-light) 50%,
          var(--el-fill-color) 75%
        );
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
          background: linear-gradient(
            90deg,
            var(--el-fill-color) 25%,
            var(--el-fill-color-light) 50%,
            var(--el-fill-color) 75%
          );
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;
        }

        .skeleton-bubble {
          width: 200px;
          height: 16px;
          border-radius: 8px;
          background: linear-gradient(
            90deg,
            var(--el-fill-color) 25%,
            var(--el-fill-color-light) 50%,
            var(--el-fill-color) 75%
          );
          background-size: 200% 100%;
          animation: shimmer 1.5s infinite;
          &.short {
            width: 120px;
          }
        }
      }
    }
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 1;
    min-height: 100%;
    box-sizing: border-box;
    gap: 12px;
    padding: 24px calc(20px + var(--ai-chat-side-overlay-width, 0px))
      calc(32px + var(--ai-chat-input-safe-height, 0px)) 20px;
    color: var(--el-text-color-placeholder);
    p {
      font-size: 13px;
    }
  }

  .messages-inner {
    padding: 24px calc(20px + var(--ai-chat-side-overlay-width, 0px))
      calc(32px + var(--ai-chat-input-safe-height, 0px)) 20px;
    min-height: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
  }

  .message-virtual-spacer {
    flex: 0 0 auto;
    pointer-events: none;
  }

  .message-item {
    content-visibility: auto;
    contain-intrinsic-size: auto 180px;
    display: flex;
    gap: 12px;
    margin-bottom: 24px;
    border-radius: 12px;
    transition:
      background-color 0.25s ease,
      box-shadow 0.25s ease;

    &.search-focused {
      content-visibility: visible;
      background: var(--el-color-primary-light-9);
      box-shadow: 0 0 0 1px var(--el-color-primary-light-5) inset;
    }

    &.user {
      flex-direction: row-reverse;
      .message-content {
        align-items: flex-end;
        flex: 0 1 auto;
        width: auto;
        max-width: min(760px, calc(100% - 48px));
        min-width: 0;
      }
      .message-header {
        flex-direction: row-reverse;
        justify-content: flex-start;
      }
      .message-bubble {
        align-self: flex-end;
        width: auto;
        background: var(--el-color-primary-light-8);
        border-radius: 12px 4px 12px 12px;
      }
      .message-actions {
        align-self: flex-end;
        width: auto;
        justify-content: flex-end;
        padding-right: 8px;
        padding-left: 0;
      }
    }

    &.assistant {
      contain-intrinsic-size: auto 260px;

      .message-content {
        min-width: min(360px, 100%);
      }

      .message-bubble {
        background: var(--el-fill-color-lighter);
        border-radius: 4px 12px 12px 12px;
      }
    }

    .message-content {
      display: flex;
      flex: 1 1 auto;
      flex-direction: column;
      align-items: flex-start;
      min-width: 0;
      max-width: min(85%, calc(100% - 48px));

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

      .message-header + :deep(.chain-segment)::before {
        top: 0;
      }

      .message-bubble {
        display: block;
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        padding: 12px 16px;
        overflow-wrap: anywhere;

        .message-text {
          font-size: 14px;
          line-height: 1.6;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .message-text-wrap {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 6px;
          min-width: 0;
        }

        .message-text.is-clamped {
          display: -webkit-box;
          overflow: hidden;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 3;
        }

        .message-expand-btn {
          align-self: flex-end;
          height: 22px;
          padding: 0;
          border: 0;
          background: transparent;
          color: var(--el-color-primary);
          cursor: pointer;
          font-size: 12px;
          line-height: 22px;

          &:hover {
            color: var(--el-color-primary-dark-2);
          }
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
          word-break: break-word;
        }
      }

      .stream-health-card {
        display: flex;
        align-items: center;
        gap: 8px;
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        margin-top: 8px;
        padding: 7px 9px;
        border: 1px solid var(--el-color-warning-light-7);
        border-radius: 6px;
        background: rgba(230, 162, 60, 0.1);
        color: var(--el-color-warning);
        font-size: 12px;
        line-height: 1.4;

        span {
          flex: 1;
          min-width: 0;
        }

        button {
          flex: 0 0 auto;
          height: 22px;
          padding: 0 8px;
          border: 1px solid var(--el-color-warning-light-5);
          border-radius: 4px;
          background: var(--el-bg-color);
          color: var(--el-color-warning);
          cursor: pointer;
          font-size: 11px;

          &:disabled {
            cursor: not-allowed;
            opacity: 0.6;
          }
        }

        &.recovered {
          border-color: var(--el-color-success-light-7);
          background: rgba(18, 183, 106, 0.1);
          color: var(--el-color-success);

          button {
            border-color: var(--el-color-success-light-5);
            color: var(--el-color-success);
          }
        }

        .spinning {
          animation: spin 1s linear infinite;
        }
      }

      .message-actions {
        display: flex;
        align-self: stretch;
        align-items: center;
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        gap: 8px;
        margin-top: 8px;
        padding-left: 22px;

        .message-footer {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 6px;
          min-width: 0;
          margin-left: auto;
          color: var(--el-text-color-placeholder);
          font-size: 11px;
          text-align: right;
        }
        .token-item {
          font-size: 11px;
          white-space: nowrap;
        }
        .token-prompt {
          color: var(--el-color-primary);
        }
        .token-reasoning {
          color: #b37feb;
        }
        .token-completion {
          color: var(--el-color-success);
        }
        .token-total {
          color: var(--el-text-color-primary);
          font-weight: 500;
        }
        .token-duration {
          color: var(--el-text-color-secondary);
        }
      }
    }

    &.user {
      contain-intrinsic-size: auto 96px;

      .message-content {
        width: fit-content;
      }

      .message-content > .message-bubble {
        align-self: flex-end;
        width: fit-content;
        min-width: 112px;
        max-width: 100%;
      }

      .message-content > .message-actions {
        align-self: flex-end;
        width: fit-content;
        max-width: 100%;
        justify-content: flex-end;
        padding-right: 8px;
        padding-left: 0;
      }
    }
  }

  &.compact {
    .messages-inner {
      padding: 12px calc(12px + var(--ai-chat-side-overlay-width, 0px))
        calc(16px + var(--ai-chat-input-safe-height, 0px)) 12px;
    }
    .message-item {
      gap: 8px;
      margin-bottom: 16px;
      .message-content {
        max-width: min(85%, calc(100% - 36px));
        .message-header {
          gap: 6px;
          margin-bottom: 4px;
        }
        .message-bubble {
          padding: 8px 12px;
          font-size: 13px;
          line-height: 1.5;
        }

        .message-actions {
          padding-left: 14px;
        }
      }
      &.user {
        .message-content {
          max-width: min(640px, calc(100% - 36px));
        }

        .message-actions {
          padding-right: 6px;
          padding-left: 0;
        }
      }
    }
  }
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}
@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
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
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

.message-enter-active {
  animation: slideIn 0.3s ease;
}
.message-leave-active {
  animation: slideIn 0.2s ease reverse;
}

:global(.message-action-menu .el-dropdown-menu__item.is-danger) {
  color: var(--el-color-danger);
}

.message-action-menu__item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 104px;
}
</style>
