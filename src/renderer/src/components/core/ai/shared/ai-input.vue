<template>
  <div class="ai-input-wrapper" :class="{ compact }">
    <div v-if="$slots.prepend" class="input-prepend">
      <slot name="prepend" />
    </div>

    <div class="ai-input-container">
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
          spellcheck="false"
        />
      </div>

      <div class="input-append">
        <div class="input-actions">
          <div class="action-left">
            <slot name="append" />
          </div>
          <div class="action-right">
            <ElDropdown
              trigger="click"
              placement="top-start"
              @command="(id: string) => (selectedKeyId = id)"
            >
              <AiActionButton
                :icon="currentKey?.providerName === 'OpenAI' ? 'ri:openai-line' : 'ri:key-2-line'"
                :text="currentKey?.displayName || currentKey?.model || '选择Key'"
                :bordered="true"
                :size="26"
                :icon-size="13"
                shape="rounded"
                :radius="8"
              />
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem
                    v-for="key in keys"
                    :key="key.id"
                    :command="key.id"
                    :class="{ 'is-active': key.id === selectedKeyId }"
                  >
                    <div class="key-option">
                      <span class="key-name">{{
                        key.displayName || key.providerName || '未命名'
                      }}</span>
                    </div>
                  </ElDropdownItem>
                  <ElDropdownItem v-if="keys.length === 0" disabled>
                    <span class="text-g-400">暂无可用 Key</span>
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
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
import { useApiKeys } from '@/components/core/ai/hooks/useApiKeys'

defineOptions({ name: 'AiInput' })

const props = defineProps<{
  disabled?: boolean
  showStop?: boolean
  compact?: boolean
}>()

const emit = defineEmits<{
  send: [text: string]
  stop: []
}>()

const inputRef = ref<InstanceType<typeof ElInput>>()
const inputText = ref('')
const isComposing = ref(false)

const { keys, selectedKeyId } = useApiKeys()

const currentKey = computed(() => keys.value.find((k) => k.id === selectedKeyId.value))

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

const setText = (text: string) => {
  inputText.value = text
}

defineExpose({ setText })
</script>

<style scoped lang="scss">
.ai-input-wrapper {
  padding: 12px 24px 20px;

  .input-prepend {
    width: 90%;
    margin: 0 auto 8px;
  }

  .ai-input-container {
    width: 90%;
    margin: 0 auto;
    background: transparent;
    border-radius: 16px;
    border: 1px solid var(--el-border-color);
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
    overflow: hidden;

    .input-main {
      padding: 4px 12px 0;

      :deep(.el-textarea__inner) {
        font-size: 14px;
        line-height: 1.5;
        padding: 8px 10px;
        box-shadow: none;
        border: none;
        background: transparent;
        scrollbar-width: none;
        -ms-overflow-style: none;

        &::-webkit-scrollbar {
          display: none;
        }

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

  &.compact {
    padding: 8px 12px 12px;

    .input-prepend {
      width: 100%;
      margin: 0 0 6px;
    }

    .ai-input-container {
      width: 100%;
      margin: 0;
    }
  }
}
</style>

<style lang="scss">
.key-option {
  display: flex;
  align-items: center;
  gap: 8px;

  .key-name {
    font-size: 13px;
    font-weight: 500;
  }

  .key-model {
    font-size: 11px;
    color: var(--el-text-color-secondary);
  }
}
</style>
