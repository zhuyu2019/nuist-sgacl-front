<template>
  <div class="ai-progressive-markdown">
    <template v-if="useBlockStreaming">
      <MarkdownRender
        v-for="chunk in displayedMarkdownChunks"
        :key="chunk.key"
        :content="chunk.content"
        :final="true"
        :smooth-streaming="false"
        :max-live-nodes="320"
        :live-node-buffer="40"
        :defer-nodes-until-visible="true"
        :viewport-priority="true"
        :batch-rendering="true"
        :initial-render-batch-size="12"
        :render-batch-size="12"
        :render-batch-delay="10"
        :render-batch-budget-ms="3"
        :render-code-blocks-as-pre="renderCodeBlocksAsPre"
        :code-block-stream="false"
        :fade="false"
        :custom-id="customId"
        :custom-html-tags="customHtmlTags"
      />
      <pre v-if="plainTail" class="ai-progressive-markdown__plain">{{ plainTail }}</pre>
    </template>
    <MarkdownRender
      v-else
      :content="targetContent"
      :final="final"
      :smooth-streaming="false"
      :max-live-nodes="320"
      :live-node-buffer="60"
      :defer-nodes-until-visible="true"
      :viewport-priority="true"
      :batch-rendering="true"
      :initial-render-batch-size="24"
      :render-batch-size="16"
      :render-batch-delay="8"
      :render-batch-budget-ms="4"
      :fade="true"
      :custom-id="customId"
      :custom-html-tags="customHtmlTags"
    />
  </div>
</template>

<script setup lang="ts">
import MarkdownRender, { useSmoothMarkdownStream } from 'markstream-vue'

defineOptions({ name: 'AiProgressiveMarkdown' })

interface RenderChunk {
  key: string
  content: string
}

const props = withDefaults(
  defineProps<{
    content?: string
    final?: boolean
    streaming?: boolean
    customId?: string
    customHtmlTags?: readonly string[]
  }>(),
  {
    content: '',
    final: true,
    streaming: false,
    customHtmlTags: () => []
  }
)

const LARGE_MARKDOWN_THRESHOLD = 4800
const LARGE_JUMP_THRESHOLD = 900
const MARKDOWN_CHUNK_TARGET = 2600
const MARKDOWN_CHUNK_HARD_LIMIT = 5200
const MARKDOWN_CHUNK_REVEAL_MS = 36

const stream = useSmoothMarkdownStream({
  minCharsPerSecond: 420,
  maxCharsPerSecond: 3600,
  targetLatencyMs: 680,
  catchUpLatencyMs: 220,
  catchUpThreshold: 1400,
  maxCommitFps: 24,
  startDelayMs: 0,
  maxCharsPerCommit: 180,
  flushOnFinish: false
})

const targetContent = ref('')
const initialized = ref(false)
const keepBlockStreaming = ref(false)
const markdownChunkLimit = ref(0)
let markdownChunkRevealTimer: ReturnType<typeof setTimeout> | null = null

const clearMarkdownChunkRevealTimer = () => {
  if (markdownChunkRevealTimer) {
    clearTimeout(markdownChunkRevealTimer)
    markdownChunkRevealTimer = null
  }
}

const syncSmoothStream = (nextContent: string, streaming: boolean, final: boolean) => {
  const next = String(nextContent || '')
  const previous = targetContent.value
  const jumpLength = next.startsWith(previous) ? next.length - previous.length : next.length
  const shouldStream =
    streaming ||
    keepBlockStreaming.value ||
    jumpLength >= LARGE_JUMP_THRESHOLD ||
    next.length >= LARGE_MARKDOWN_THRESHOLD ||
    !stream.caughtUp.value

  initialized.value = true
  targetContent.value = next
  keepBlockStreaming.value = shouldStream

  if (!shouldStream) {
    stream.reset(next)
    if (final) stream.finish({ flush: true })
    markdownChunkLimit.value = 0
    return
  }

  const currentSource = stream.source.value
  if (!next.startsWith(currentSource)) {
    stream.reset('')
    if (next) stream.enqueue(next)
  } else if (next.length > currentSource.length) {
    stream.enqueue(next.slice(currentSource.length))
  }

  if (final || !streaming) {
    stream.finish({ flush: false })
  }
}

watch(
  () => [props.content, props.streaming, props.final] as const,
  ([content, streaming, final]) => syncSmoothStream(content || '', streaming, final),
  { immediate: true }
)

function splitLines(content: string): string[] {
  return content.match(/[^\n]*\n|[^\n]+$/g) || (content ? [content] : [])
}

function getFlushableMarkdownEnd(content: string, final: boolean): number {
  if (!content) return 0
  if (final) return content.length

  const lines = splitLines(content)
  let inFence = false
  let fenceChar = ''
  let offset = 0
  let boundaryEnd = 0

  for (const line of lines) {
    const trimmed = line.trimStart()
    const fenceMatch = trimmed.match(/^(```+|~~~+)/)
    if (fenceMatch) {
      const marker = fenceMatch[1]
      if (!inFence) {
        inFence = true
        fenceChar = marker[0]
      } else if (marker[0] === fenceChar) {
        inFence = false
        fenceChar = ''
      }
    }

    offset += line.length
    if (!inFence && !line.trim()) boundaryEnd = offset
  }

  return boundaryEnd
}

function buildMarkdownChunks(content: string): RenderChunk[] {
  if (!content) return []

  const lines = splitLines(content)
  const chunks: RenderChunk[] = []
  let current = ''
  let currentStart = 0
  let offset = 0
  let inFence = false
  let fenceChar = ''

  const pushCurrent = () => {
    if (!current) return
    const end = currentStart + current.length
    chunks.push({
      key: `${currentStart}:${end}`,
      content: current
    })
    current = ''
    currentStart = end
  }

  for (const line of lines) {
    const lineStart = offset
    const trimmed = line.trimStart()
    const fenceMatch = trimmed.match(/^(```+|~~~+)/)

    if (!current) currentStart = lineStart
    current += line
    offset += line.length

    if (fenceMatch) {
      const marker = fenceMatch[1]
      if (!inFence) {
        inFence = true
        fenceChar = marker[0]
      } else if (marker[0] === fenceChar) {
        inFence = false
        fenceChar = ''
      }
    }

    const isBlankLine = !line.trim()
    const isHeading = /^#{1,6}\s/.test(trimmed)
    const canSplit = !inFence && (isBlankLine || isHeading)
    if (current.length >= MARKDOWN_CHUNK_TARGET && canSplit) {
      pushCurrent()
    } else if (!inFence && current.length >= MARKDOWN_CHUNK_HARD_LIMIT) {
      pushCurrent()
    }
  }

  pushCurrent()
  return chunks
}

const visibleContent = computed(() => (useBlockStreaming.value ? stream.visible.value : targetContent.value))
const streamIsFinal = computed(() => Boolean(props.final && stream.final.value))
const useBlockStreaming = computed(
  () =>
    keepBlockStreaming.value ||
    props.streaming ||
    targetContent.value.length >= LARGE_MARKDOWN_THRESHOLD ||
    !stream.caughtUp.value
)
const renderCodeBlocksAsPre = computed(
  () => useBlockStreaming.value || targetContent.value.length >= LARGE_MARKDOWN_THRESHOLD
)
const markdownPrefixEnd = computed(() =>
  getFlushableMarkdownEnd(visibleContent.value, streamIsFinal.value)
)
const markdownPrefix = computed(() => visibleContent.value.slice(0, markdownPrefixEnd.value))
const livePlainTail = computed(() => visibleContent.value.slice(markdownPrefixEnd.value))
const markdownChunks = computed(() => buildMarkdownChunks(markdownPrefix.value))

const displayedMarkdownChunks = computed<RenderChunk[]>(() => {
  if (!useBlockStreaming.value) return markdownChunks.value
  const total = markdownChunks.value.length
  if (total <= 1) return markdownChunks.value
  const limit = Math.min(total, Math.max(1, markdownChunkLimit.value))
  return markdownChunks.value.slice(0, limit)
})

const plainTail = computed(() => {
  const renderedCount = displayedMarkdownChunks.value.length
  const hiddenMarkdownTail =
    renderedCount < markdownChunks.value.length
      ? markdownChunks.value
          .slice(renderedCount)
          .map((chunk) => chunk.content)
          .join('')
      : ''
  return hiddenMarkdownTail + livePlainTail.value
})

const scheduleMarkdownChunkReveal = () => {
  if (markdownChunkRevealTimer || !useBlockStreaming.value) return
  if (markdownChunkLimit.value >= markdownChunks.value.length) return
  markdownChunkRevealTimer = setTimeout(() => {
    markdownChunkRevealTimer = null
    if (!useBlockStreaming.value) return
    markdownChunkLimit.value = Math.min(markdownChunks.value.length, markdownChunkLimit.value + 1)
    scheduleMarkdownChunkReveal()
  }, MARKDOWN_CHUNK_REVEAL_MS)
}

watch(
  () => [useBlockStreaming.value, markdownChunks.value.length, markdownPrefix.value.length] as const,
  ([streamingBlocks, total]) => {
    clearMarkdownChunkRevealTimer()
    if (!streamingBlocks || total <= 1) {
      markdownChunkLimit.value = total
      return
    }
    if (markdownChunkLimit.value <= 0 || markdownChunkLimit.value > total) {
      markdownChunkLimit.value = 1
    }
    scheduleMarkdownChunkReveal()
  },
  { immediate: true, flush: 'post' }
)

onUnmounted(() => {
  clearMarkdownChunkRevealTimer()
})
</script>

<style scoped lang="scss">
.ai-progressive-markdown {
  min-width: 0;

  &__plain {
    margin: 0;
    color: var(--el-text-color-primary);
    font-family: inherit;
    font-size: 14px;
    line-height: 1.75;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  :deep(.markdown-render + .markdown-render),
  :deep(.node-renderer + .node-renderer),
  :deep(.markdown-render + .ai-progressive-markdown__plain),
  :deep(.node-renderer + .ai-progressive-markdown__plain) {
    margin-top: 8px;
  }
}
</style>
