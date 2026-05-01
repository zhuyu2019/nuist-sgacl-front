<template>
  <div class="chat-input-wrapper">
    <div class="chat-input-container">
      <div v-if="$slots.prepend" class="input-prepend">
        <slot name="prepend" />
      </div>

      <div class="input-main">
        <ElInput
          ref="inputRef"
          v-model="inputText"
          type="textarea"
          :autosize="{ minRows: 1, maxRows: 4 }"
          :disabled="disabled"
          placeholder="输入消息..."
          resize="none"
          @keydown.enter.exact.prevent="handleSend"
          @keydown.enter.shift.exact="handleNewLine"
          @compositionstart="isComposing = true"
          @compositionend="isComposing = false"
        />
      </div>

      <div class="input-append">
        <div class="input-actions">
          <div class="action-left">
            <slot name="append" />
          </div>
          <div class="action-right">
            <AiActionButton
              v-if="showStop"
              icon="ri:stop-circle-line"
              text="停止"
              type="danger"
              :size="28"
              :icon-size="14"
              shape="rounded"
              :radius="10"
              @click="$emit('stop')"
            />
            <AiActionButton
              v-else
              icon="ri:send-plane-line"
              text="发送"
              type="primary"
              :size="28"
              :icon-size="14"
              shape="rounded"
              :radius="10"
              :disabled="!inputText.trim()"
              @click="handleSend"
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import AiActionButton from '@/components/core/ai/ai-action-button.vue'

defineOptions({ name: 'ChatInput' })

const props = defineProps<{
  disabled?: boolean
  showStop?: boolean
}>()

const emit = defineEmits<{
  send: [text: string]
  stop: []
}>()

const inputText = ref('')
const isComposing = ref(false)

const handleSend = () => {
  if (isComposing.value) return
  const text = inputText.value.trim()
  if (!text || props.disabled) return
  inputText.value = ''
  emit('send', text)
}

const handleNewLine = () => {
  inputText.value += '\n'
}
</script>

<style scoped lang="scss">
.chat-input-wrapper {
  padding: 12px 24px 20px;

  .chat-input-container {
    width: 90%;
    margin: 0 auto;
    background: transparent;
    border-radius: 16px;
    border: 1px solid var(--el-border-color);
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
    overflow: hidden;

    .input-prepend {
      padding: 10px 12px;
      background: transparent;
    }

    .input-main {
      padding: 4px 12px 0;

      :deep(.el-textarea__inner) {
        font-size: 14px;
        line-height: 1.5;
        padding: 8px 10px;
        box-shadow: none;
        border: none;
        background: transparent;

        &:focus {
          box-shadow: none;
        }
      }
    }

    .input-append {
      padding: 0 12px 8px;
      background: transparent;

      .input-actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .action-left {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .action-right {
        display: flex;
        align-items: center;
        gap: 6px;
      }
    }
  }
}
</style>
