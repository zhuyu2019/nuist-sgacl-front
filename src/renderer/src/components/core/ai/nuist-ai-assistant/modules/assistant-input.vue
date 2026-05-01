<template>
  <div class="assistant-input">
    <ElInput
      ref="inputRef"
      v-model="inputText"
      type="textarea"
      :rows="3"
      :disabled="disabled"
      placeholder="输入消息..."
      resize="none"
      @keydown.enter.exact.prevent="handleSend"
      @compositionstart="isComposing = true"
      @compositionend="isComposing = false"
    />
    <div class="input-actions">
      <div class="left-actions">
        <NuistIconButton icon="ri:attachment-line" title="附件" />
        <NuistIconButton icon="ri:image-line" title="图片" />
      </div>
      <div class="right-actions">
        <ElButton
          v-if="showStop"
          type="danger"
          size="small"
          :icon="VideoPause"
          @click="$emit('stop')"
        >
          停止
        </ElButton>
        <ElButton
          v-else
          type="primary"
          size="small"
          :disabled="!inputText.trim()"
          :icon="Promotion"
          @click="handleSend"
        >
          发送
        </ElButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Promotion, VideoPause } from '@element-plus/icons-vue'

defineOptions({ name: 'AssistantInput' })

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
  if (!text) return
  inputText.value = ''
  emit('send', text)
}

const setText = (text: string) => {
  inputText.value = text
}

defineExpose({ setText })
</script>

<style scoped lang="scss">
.assistant-input {
  padding: 8px 12px;
  border-top: 1px solid var(--el-border-color-light);

  :deep(.el-textarea__inner) {
    font-size: 13px;
    line-height: 1.5;
  }

  .input-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 6px;

    .left-actions,
    .right-actions {
      display: flex;
      align-items: center;
      gap: 4px;
    }
  }
}
</style>
