<template>
  <section
    v-if="asks.length"
    class="ai-ask-panel"
    :class="{ compact }"
    aria-label="待回答问询"
  >
    <div v-for="ask in asks" :key="ask.askId" class="ai-ask-card">
      <div class="ai-ask-card__header">
        <div class="ai-ask-card__title">
          <NuistSvgIcon icon="ri:question-answer-line" :size="15" />
          <span>{{ ask.label || '需要你确认' }}</span>
        </div>
        <span class="ai-ask-card__meta">{{ ask.questions.length }} 个问题</span>
      </div>

      <div class="ai-ask-card__body">
        <div v-for="question in ask.questions" :key="question.id" class="ai-ask-question">
          <div class="ai-ask-question__top">
            <span>{{ question.header || '请选择' }}</span>
            <em>{{ question.multiSelect ? '可多选' : '单选' }}</em>
          </div>
          <p class="ai-ask-question__text">{{ question.question }}</p>

          <div class="ai-ask-options">
            <button
              v-for="option in question.options"
              :key="`${ask.askId}-${question.id}-${option.label}`"
              type="button"
              :class="[
                'ai-ask-option',
                { selected: isSelected(ask.askId, question.id, option.label) }
              ]"
              @click="toggleOption(ask.askId, question, option.label)"
            >
              <span class="ai-ask-option__indicator" />
              <span class="ai-ask-option__content">
                <span class="ai-ask-option__label">{{ option.label }}</span>
                <small v-if="option.description">{{ option.description }}</small>
              </span>
            </button>

            <div
              :class="[
                'ai-ask-option',
                'ai-ask-option--custom',
                { selected: Boolean(getCustomAnswer(ask.askId, question.id).trim()) }
              ]"
            >
              <span class="ai-ask-option__indicator" />
              <span class="ai-ask-option__content">
                <span class="ai-ask-option__label">自定义输入</span>
                <ElInput
                  :model-value="getCustomAnswer(ask.askId, question.id)"
                  class="ai-ask-custom"
                  size="small"
                  placeholder="输入自己的答案..."
                  clearable
                  @update:model-value="
                    setCustomAnswer(ask.askId, question.id, String($event || ''))
                  "
                />
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="ai-ask-card__actions">
        <span class="ai-ask-card__hint">回答后模型会继续本轮执行</span>
        <button
          type="button"
          class="ai-ask-submit"
          :disabled="!canSubmit(ask)"
          @click="submitAsk(ask)"
        >
          提交选择
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type {
  ActiveToolAskItem,
  ToolAskAnswer,
  ToolAskQuestion
} from '../../composables/infra/message-events'

defineOptions({ name: 'AiAskPanel' })

const props = withDefaults(
  defineProps<{
    asks: ActiveToolAskItem[]
    compact?: boolean
  }>(),
  {
    compact: false
  }
)

const emit = defineEmits<{
  resolveAsk: [askId: string, answers: ToolAskAnswer[]]
}>()

const selectedState = reactive<Record<string, Record<string, string[]>>>({})
const customState = reactive<Record<string, Record<string, string>>>({})

const ensureBucket = <T extends string[] | string>(
  state: Record<string, Record<string, T>>,
  askId: string
) => {
  if (!state[askId]) state[askId] = {}
  return state[askId]
}

const getSelected = (askId: string, questionId: string): string[] =>
  selectedState[askId]?.[questionId] || []

const getCustomAnswer = (askId: string, questionId: string): string =>
  customState[askId]?.[questionId] || ''

const isSelected = (askId: string, questionId: string, label: string): boolean =>
  getSelected(askId, questionId).includes(label)

const toggleOption = (askId: string, question: ToolAskQuestion, label: string) => {
  const selectedBucket = ensureBucket(selectedState, askId)
  const customBucket = ensureBucket(customState, askId)
  customBucket[question.id] = ''

  const current = selectedBucket[question.id] || []
  selectedBucket[question.id] = question.multiSelect
    ? current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label]
    : [label]
}

const setCustomAnswer = (askId: string, questionId: string, value: string) => {
  const customBucket = ensureBucket(customState, askId)
  customBucket[questionId] = value
  if (value.trim()) {
    const selectedBucket = ensureBucket(selectedState, askId)
    selectedBucket[questionId] = []
  }
}

const getQuestionAnswer = (askId: string, question: ToolAskQuestion): string[] => {
  const custom = getCustomAnswer(askId, question.id).trim()
  return custom ? [custom] : getSelected(askId, question.id)
}

const canSubmit = (ask: ActiveToolAskItem): boolean => {
  return (
    ask.questions.length > 0 &&
    ask.questions.every((question) => getQuestionAnswer(ask.askId, question).length > 0)
  )
}

const submitAsk = (ask: ActiveToolAskItem) => {
  if (!canSubmit(ask)) return
  emit(
    'resolveAsk',
    ask.askId,
    ask.questions.map((question) => ({
      questionId: question.id,
      selected: getQuestionAnswer(ask.askId, question)
    }))
  )
}

watch(
  () => props.asks.map((ask) => ask.askId),
  (askIds) => {
    const activeIds = new Set(askIds)
    for (const key of Object.keys(selectedState)) {
      if (!activeIds.has(key)) delete selectedState[key]
    }
    for (const key of Object.keys(customState)) {
      if (!activeIds.has(key)) delete customState[key]
    }
  },
  { immediate: true }
)
</script>

<style scoped lang="scss">
.ai-ask-panel {
  display: grid;
  gap: 10px;
  box-sizing: border-box;
  width: 100%;
  padding: 0 24px;
  margin: 0 0 10px;

  &.compact {
    padding: 0 12px;
    margin-bottom: 8px;

    .ai-ask-card {
      width: 100%;
      padding: 10px;
    }
  }
}

.ai-ask-card {
  display: grid;
  gap: 10px;
  box-sizing: border-box;
  width: 90%;
  margin: 0 auto;
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--el-color-primary-light-5) 52%, transparent);
  border-radius: 14px;
  background:
    linear-gradient(
      135deg,
      color-mix(in srgb, var(--el-color-primary-light-9) 76%, transparent),
      color-mix(in srgb, var(--el-bg-color) 92%, transparent)
    );
  box-shadow: 0 16px 44px color-mix(in srgb, var(--el-color-primary) 12%, transparent);
  backdrop-filter: blur(16px);
}

.ai-ask-card__header,
.ai-ask-card__actions,
.ai-ask-question__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ai-ask-card__title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  color: var(--el-text-color-primary);
  font-size: 13px;
  font-weight: 700;
}

.ai-ask-card__meta,
.ai-ask-card__hint,
.ai-ask-question__top em {
  color: var(--el-text-color-placeholder);
  font-size: 11px;
  font-style: normal;
}

.ai-ask-card__body {
  display: grid;
  gap: 10px;
}

.ai-ask-question {
  display: grid;
  gap: 8px;
}

.ai-ask-question__top {
  color: var(--el-text-color-primary);
  font-size: 12px;
  font-weight: 650;
}

.ai-ask-question__text {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.55;
}

.ai-ask-options {
  display: grid;
  gap: 7px;
}

.ai-ask-option {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 8px 11px;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 72%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--el-bg-color) 78%, transparent);
  color: var(--el-text-color-secondary);
  cursor: pointer;
  font: inherit;
  text-align: left;
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    color 0.15s ease,
    transform 0.15s ease;

  &:hover {
    border-color: var(--el-color-primary-light-5);
    background: color-mix(in srgb, var(--el-color-primary-light-9) 68%, white);
    transform: translateY(-1px);
  }

  &.selected {
    border-color: var(--el-color-primary);
    background: color-mix(in srgb, var(--el-color-primary-light-8) 66%, white);
    color: var(--el-color-primary);

    .ai-ask-option__indicator {
      border-color: var(--el-color-primary);
      background: var(--el-color-primary);
      box-shadow: inset 0 0 0 3px #fff;
    }
  }
}

.ai-ask-option__indicator {
  flex: 0 0 auto;
  width: 14px;
  height: 14px;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 82%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--el-bg-color) 92%, transparent);
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    box-shadow 0.15s ease;
}

.ai-ask-option__content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  flex: 1 1 auto;
}

.ai-ask-option__label {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 700;
}

.ai-ask-option small {
  min-width: 0;
  color: var(--el-text-color-placeholder);
  font-size: 11px;
  line-height: 1.45;
  text-align: right;
}

.ai-ask-option--custom {
  cursor: default;

  &:hover {
    transform: none;
  }

  .ai-ask-custom {
    flex: 1 1 auto;
    min-width: 160px;

    :deep(.el-input__wrapper) {
      background: color-mix(in srgb, var(--el-bg-color) 88%, transparent);
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--el-border-color) 66%, transparent) inset;
    }
  }
}

.ai-ask-submit {
  height: 30px;
  padding: 0 14px;
  border: 0;
  border-radius: 9px;
  background: var(--el-color-primary);
  color: #fff;
  cursor: pointer;
  font-size: 12px;
  font-weight: 700;

  &:disabled {
    background: var(--el-fill-color-dark);
    color: var(--el-text-color-placeholder);
    cursor: not-allowed;
  }
}
</style>
