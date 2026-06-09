<template>
  <div class="nuist-chat-input">
    <div
      class="input-container"
      :class="{ 'is-drag-over': isDragOver }"
      @dragover.prevent="handleDragOver"
      @dragleave.prevent="handleDragLeave"
      @drop.prevent="handleDrop"
      @paste="handlePaste"
    >
      <div v-if="$slots.prepend" class="input-toolbar">
        <div class="toolbar-left">
          <slot name="prepend" />
        </div>
        <div v-if="$slots.toolbarRight" class="toolbar-right">
          <slot name="toolbarRight" />
        </div>
      </div>

      <div class="input-main">
        <slot name="attachments" />
        <ElInput
          ref="inputRef"
          :model-value="modelValue"
          type="textarea"
          :autosize="{ minRows: minRows, maxRows: maxRows }"
          :disabled="disabled"
          :placeholder="placeholder"
          resize="none"
          spellcheck="false"
          @update:model-value="handleInput"
          @keydown.enter.exact.prevent="handleSend"
          @keydown.enter.shift.exact="handleNewLine"
          @compositionstart="isComposing = true"
          @compositionend="isComposing = false"
        />
      </div>

      <div v-if="$slots.append || $slots.appendRight" class="input-append">
        <div class="input-actions">
          <div class="action-left">
            <slot name="append" />
          </div>
          <div class="action-right">
            <slot name="appendRight">
              <ElButton type="primary" :disabled="!modelValue.trim() || disabled" @click="handleSend">
                发送
              </ElButton>
            </slot>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistChatInput' })

const props = withDefaults(
  defineProps<{
    modelValue: string
    placeholder?: string
    disabled?: boolean
    hasAttachments?: boolean
    minRows?: number
    maxRows?: number
  }>(),
  {
    placeholder: '输入消息',
    disabled: false,
    hasAttachments: false,
    minRows: 2,
    maxRows: 5
  }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  pasteImages: [files: File[]]
  dropImages: [files: File[]]
  pasteFiles: [files: File[]]
  dropFiles: [files: File[]]
  send: [text: string]
}>()

const inputRef = ref()
const isComposing = ref(false)
const isDragOver = ref(false)

const handleInput = (value: string | number) => {
  emit('update:modelValue', String(value))
}

const handleSend = () => {
  if (isComposing.value || props.disabled) return
  const text = props.modelValue.trim()
  if (!text && !props.hasAttachments) return
  emit('send', text)
}

const handleNewLine = () => {
  emit('update:modelValue', `${props.modelValue}\n`)
}

const pickImageFiles = (files: File[]) => files.filter((file) => file.type.startsWith('image/'))
const pickUsefulFiles = (files: File[]) => files.filter((file) => file.size > 0)

const handlePaste = (event: ClipboardEvent) => {
  const files = pickUsefulFiles(Array.from(event.clipboardData?.files || []))
  if (files.length === 0) return
  event.preventDefault()
  const images = pickImageFiles(files)
  if (images.length === files.length) {
    emit('pasteImages', files)
    return
  }
  emit('pasteFiles', files)
}

const handleDragOver = (event: DragEvent) => {
  const hasFile = Array.from(event.dataTransfer?.items || []).some((item) => item.kind === 'file')
  if (hasFile) isDragOver.value = true
}

const handleDragLeave = () => {
  isDragOver.value = false
}

const handleDrop = (event: DragEvent) => {
  isDragOver.value = false
  const files = pickUsefulFiles(Array.from(event.dataTransfer?.files || []))
  if (files.length === 0) return
  const images = pickImageFiles(files)
  if (images.length === files.length) {
    emit('dropImages', files)
    return
  }
  emit('dropFiles', files)
}

defineExpose({ inputRef })
</script>

<style scoped lang="scss">
.nuist-chat-input {
  width: 100%;
  height: 100%;

  .input-container {
    display: flex;
    height: 100%;
    flex-direction: column;
    width: 100%;
    overflow: hidden;
    background: var(--default-box-color);
    border-radius: 8px;
    border: 1px solid transparent;
    transition:
      border-color 0.16s ease,
      background 0.16s ease;

    &.is-drag-over {
      border-color: var(--theme-color);
      background: color-mix(in srgb, var(--theme-color) 5%, var(--default-box-color));
    }
  }

  .input-toolbar {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 10px 2px;
  }

  .toolbar-left,
  .toolbar-right {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }

  .input-main {
    display: flex;
    flex: 1;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    padding: 4px 10px 0;

    :deep(.el-textarea) {
      flex: 1;
      min-height: 0;
    }

    :deep(.el-textarea__inner) {
      min-height: 36px !important;
      height: 100%;
      padding: 4px 0 6px;
      font-size: 14px;
      line-height: 1.5;
      color: var(--el-text-color-primary);
      background: transparent;
      border: none;
      box-shadow: none;
      scrollbar-width: none;
      -ms-overflow-style: none;

      &::-webkit-scrollbar {
        display: none;
      }

      &:focus {
        box-shadow: none;
      }
    }

    :deep(.el-textarea) {
      height: 100%;
    }
  }

  .input-append {
    flex-shrink: 0;
    padding: 0 10px 8px;
  }

  .input-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .action-left,
  .action-right {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
}
</style>
