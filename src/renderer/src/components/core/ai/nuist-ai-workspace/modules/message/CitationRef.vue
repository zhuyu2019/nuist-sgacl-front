<script setup lang="ts">
import { computed, ref } from 'vue'
import MarkdownRender from 'markstream-vue'
import request from '@/utils/http'

const props = defineProps<{
  node?: {
    type: string
    attrs: Record<string, string> | [string, string][]
    content?: string
  }
  customId?: string
  isDark?: boolean
}>()

function getAttr(key: string): string | undefined {
  const a = props.node?.attrs
  if (!a) return
  if (Array.isArray(a)) {
    return a.find(([k]) => k === key)?.[1]
  }
  return (a as Record<string, string>)[key]
}

const idx = computed(() => getAttr('idx'))
const title = computed(() => getAttr('title') || '')
const docId = computed(() => getAttr('doc-id') || '')
const chunkIndex = computed(() => Number(getAttr('chunk-index')) || 0)
const kbId = computed(() => getAttr('kb-id') || '')

const displayText = computed(() => props.node?.content ?? `[${idx.value ?? '?'}]`)

const chunkText = ref('')
const loading = ref(false)
const fetched = ref(false)

function onShow() {
  if (!docId.value || !kbId.value || fetched.value) return
  fetched.value = true
  loading.value = true
  request
    .get({
      url: `/api/knowledge/${kbId.value}/chunk/${docId.value}/${chunkIndex.value}`
    })
    .then((res: any) => {
      chunkText.value = res?.text ?? ''
    })
    .catch(() => {
      chunkText.value = '(加载失败)'
    })
    .finally(() => {
      loading.value = false
    })
}
</script>

<template>
  <span class="citation-ref-wrapper">
    <ElPopover trigger="hover" placement="top" :width="320" :show-arrow="true" @show="onShow">
      <template #reference>
        <sup class="citation-ref">{{ displayText }}</sup>
      </template>
      <template v-if="title">
        <div class="citation-card">
          <div class="citation-card__header">
            <span class="citation-card__icon">📄</span>
            <span class="citation-card__title">{{ title }}</span>
          </div>
          <ElScrollbar v-if="fetched && !loading" max-height="200px">
            <div class="citation-card__body">
              <MarkdownRender
                :content="chunkText"
                :custom-id="customId"
                :is-dark="isDark"
                :typewriter="false"
                :viewport-priority="false"
                :defer-nodes-until-visible="false"
                :max-live-nodes="0"
                :batch-rendering="false"
              />
            </div>
          </ElScrollbar>
          <div v-else-if="loading" class="citation-card__loading">
            <span class="loading-dot">●</span><span class="loading-dot">●</span
            ><span class="loading-dot">●</span>
          </div>
          <div v-else class="citation-card__loading">悬停加载内容...</div>
        </div>
      </template>
      <div v-else class="citation-card citation-card--empty">暂无引用信息</div>
    </ElPopover>
  </span>
</template>

<style scoped>
.citation-ref-wrapper {
  display: inline;
  position: relative;
}

.citation-ref {
  color: var(--el-color-primary);
  cursor: pointer;
  font-weight: 700;
  font-size: 0.7em;
  line-height: 1;
  vertical-align: super;
  background: color-mix(in srgb, var(--el-color-primary) 12%, transparent);
  padding: 1px 3px;
  border-radius: 3px;
  margin: 0 1px;
  user-select: none;
  transition: background 0.15s;
}
.citation-ref:hover {
  background: color-mix(in srgb, var(--el-color-primary) 22%, transparent);
}

.citation-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.citation-card__header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  font-size: 13px;
  color: var(--el-text-color-primary);
}
.citation-card__icon {
  font-size: 14px;
}
.citation-card__title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.citation-card__body {
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
  word-break: break-word;
  background: color-mix(in srgb, var(--el-color-primary) 6%, transparent);
  padding: 10px 12px;
  border-radius: 8px;
}
.citation-card__body p {
  margin: 0 0 4px;
}
.citation-card__loading {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  text-align: center;
  padding: 16px 0;
}
.citation-card__loading .loading-dot {
  display: inline-block;
  animation: loadingPulse 1.4s ease-in-out infinite;
}
.citation-card__loading .loading-dot:nth-child(2) {
  animation-delay: 0.2s;
}
.citation-card__loading .loading-dot:nth-child(3) {
  animation-delay: 0.4s;
}
@keyframes loadingPulse {
  0%,
  80%,
  100% {
    opacity: 0.3;
    transform: scale(0.8);
  }
  40% {
    opacity: 1;
    transform: scale(1);
  }
}
.citation-card--empty {
  color: var(--el-text-color-placeholder);
  font-size: 12px;
  text-align: center;
}
</style>
