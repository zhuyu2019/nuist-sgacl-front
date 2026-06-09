<template>
  <section v-if="result" class="markdown-ai-result-panel" :class="{ compact }">
    <div class="markdown-ai-result-card">
      <div class="markdown-ai-result-card__header">
        <div class="markdown-ai-result-card__title">
          <NuistSvgIcon :icon="actionMeta.icon" :size="15" />
          <span>{{ actionMeta.title }}</span>
        </div>
        <span class="markdown-ai-result-card__meta">{{ actionMeta.meta }}</span>
      </div>

      <p class="markdown-ai-result-card__text">
        {{ actionMeta.question }}
      </p>

      <div class="markdown-ai-result-card__summary">
        <NuistSvgIcon icon="ri:check-line" :size="13" />
        <span>{{ actionMeta.summary }}</span>
      </div>

      <div class="markdown-ai-result-card__footer">
        <span class="markdown-ai-result-card__hint">确认后会写回当前笔记</span>
        <div class="markdown-ai-result-card__actions">
          <button type="button" class="markdown-ai-result-btn ghost" @click="emit('cancel')">
            取消
          </button>
          <button
            type="button"
            class="markdown-ai-result-btn ghost"
            :disabled="regenerating"
            @click="emit('regenerate')"
          >
            {{ regenerating ? '生成中' : '重新生成' }}
          </button>
          <button type="button" class="markdown-ai-result-btn apply" @click="emit('apply')">
            {{ actionMeta.applyLabel }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { MarkdownAiAction } from '@/types/markdown-ai'

defineOptions({ name: 'MarkdownAiResultPanel' })

const props = withDefaults(
  defineProps<{
    action: MarkdownAiAction
    result: string
    compact?: boolean
    regenerating?: boolean
  }>(),
  {
    compact: false,
    regenerating: false
  }
)

const emit = defineEmits<{
  apply: []
  regenerate: []
  cancel: []
}>()

const ACTION_META: Record<
  MarkdownAiAction,
  {
    icon: string
    title: string
    meta: string
    question: string
    summary: string
    applyLabel: string
  }
> = {
  expand: {
    icon: 'ri:text-wrap',
    title: '扩写结果',
    meta: '替换建议',
    question: '是否用扩写后的内容替换原选中文本？',
    summary: '扩写内容已生成，可确认后写回当前笔记。',
    applyLabel: '替换原文'
  },
  continue: {
    icon: 'ri:chat-forward-line',
    title: '续写结果',
    meta: '插入建议',
    question: '是否把续写内容插入到原选中文本之后？',
    summary: '续写内容已生成，可确认后插入到选区后方。',
    applyLabel: '插入到后面'
  },
  polish: {
    icon: 'ri:magic-line',
    title: '润色结果',
    meta: '替换建议',
    question: '是否用润色后的内容替换原选中文本？',
    summary: '润色内容已生成，可确认后写回当前笔记。',
    applyLabel: '替换原文'
  },
  explain: {
    icon: 'ri:lightbulb-line',
    title: '解释结果',
    meta: '解释建议',
    question: '是否把解释内容插入到原选中文本之后？',
    summary: '解释内容已生成，可确认后插入到选区后方。',
    applyLabel: '插入解释'
  }
}

const actionMeta = computed(() => ACTION_META[props.action])
</script>

<style scoped lang="scss">
.markdown-ai-result-panel {
  display: grid;
  gap: 10px;
  box-sizing: border-box;
  width: 100%;
  padding: 0 24px;
  margin: 0 0 10px;

  &.compact {
    padding: 0 12px;
    margin-bottom: 8px;

    .markdown-ai-result-card {
      width: 100%;
      padding: 10px;
    }
  }
}

.markdown-ai-result-card {
  display: grid;
  gap: 10px;
  box-sizing: border-box;
  width: 90%;
  margin: 0 auto;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--el-color-success-light-5) 58%, transparent);
  border-radius: 14px;
  background:
    linear-gradient(
      135deg,
      color-mix(in srgb, var(--el-color-success-light-9) 72%, transparent),
      color-mix(in srgb, var(--el-bg-color) 92%, transparent)
    );
  box-shadow: 0 16px 44px color-mix(in srgb, var(--el-color-success) 12%, transparent);
  backdrop-filter: blur(16px);
}

.markdown-ai-result-card__header,
.markdown-ai-result-card__footer,
.markdown-ai-result-card__actions,
.markdown-ai-result-card__title {
  display: flex;
  align-items: center;
}

.markdown-ai-result-card__header,
.markdown-ai-result-card__footer {
  justify-content: space-between;
  gap: 10px;
}

.markdown-ai-result-card__title {
  gap: 7px;
  min-width: 0;
  color: var(--el-text-color-primary);
  font-size: 13px;
  font-weight: 700;
}

.markdown-ai-result-card__meta {
  flex: 0 0 auto;
  padding: 3px 7px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--el-color-success-light-8) 72%, transparent);
  color: var(--el-color-success-dark-2);
  font-size: 11px;
  font-weight: 700;
}

.markdown-ai-result-card__text {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.55;
}

.markdown-ai-result-card__summary {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 10px;
  border: 1px solid color-mix(in srgb, var(--el-border-color-light) 82%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--el-bg-color) 82%, transparent);
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.55;

  :deep(.nuist-svg-icon) {
    flex: 0 0 auto;
    color: var(--el-color-success);
  }
}

.markdown-ai-result-card__hint {
  min-width: 0;
  overflow: hidden;
  color: var(--el-text-color-placeholder);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.markdown-ai-result-card__actions {
  flex: 0 0 auto;
  gap: 8px;
}

.markdown-ai-result-btn {
  height: 30px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: 9px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;
  transition:
    color 0.15s ease,
    background 0.15s ease,
    border-color 0.15s ease,
    transform 0.15s ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  &.apply {
    background: var(--el-color-primary);
    color: #fff;
  }

  &.ghost {
    border-color: color-mix(in srgb, var(--el-border-color) 78%, transparent);
    background: color-mix(in srgb, var(--el-bg-color) 88%, transparent);
    color: var(--el-text-color-secondary);
  }
}

@media (max-width: 720px) {
  .markdown-ai-result-panel {
    padding: 0 12px;
  }

  .markdown-ai-result-card {
    width: 100%;
  }

  .markdown-ai-result-card__footer {
    align-items: stretch;
    flex-direction: column;
  }

  .markdown-ai-result-card__actions {
    justify-content: flex-end;
  }
}
</style>
