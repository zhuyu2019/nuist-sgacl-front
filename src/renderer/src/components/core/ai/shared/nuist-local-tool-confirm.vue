<template>
  <ElDialog
    :model-value="visible"
    title="终端命令确认"
    width="520px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:visible', $event)"
  >
    <div class="terminal-confirm">
      <div class="info-row">
        <NuistSvgIcon icon="ri:terminal-box-line" :size="18" />
        <span class="info-label">命令:</span>
      </div>
      <div class="terminal-code-block">
        <span class="terminal-prompt">$</span>
        <code>{{ delegate?.arguments?.command || '' }}</code>
      </div>

      <div v-if="delegate?.arguments?.description" class="desc-row">
        <span class="info-label">说明:</span>
        <span class="info-value">{{ delegate.arguments.description }}</span>
      </div>

      <div v-if="delegate?.arguments?.workdir" class="desc-row">
        <span class="info-label">目录:</span>
        <span class="info-value">{{ delegate.arguments.workdir }}</span>
      </div>
    </div>

    <template #footer>
      <ElButton @click="$emit('cancel')">取消</ElButton>
      <ElButton type="primary" @click="$emit('confirm')">执行</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
interface DelegateArgs {
  command: string
  description?: string
  workdir?: string
}

interface DelegateInfo {
  tool_call_id: string
  name: string
  label: string
  icon: string
  arguments: DelegateArgs
  arguments_json: string
  is_sensitive: boolean
}

interface Props {
  visible: boolean
  delegate: DelegateInfo | null
}

defineProps<Props>()

defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()
</script>

<style scoped lang="scss">
.terminal-confirm {
  .info-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
  }

  .info-label {
    font-size: 13px;
    color: var(--el-text-color-secondary);
    font-weight: 500;
  }

  .info-value {
    font-size: 13px;
    color: var(--el-text-color-primary);
  }

  .desc-row {
    margin-top: 12px;
    display: flex;
    gap: 8px;
    align-items: flex-start;
  }

  .terminal-code-block {
    background: #1a1a2e;
    border-radius: 8px;
    padding: 12px 16px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace;
    font-size: 14px;
    line-height: 1.6;
    overflow-x: auto;

    .terminal-prompt {
      color: #00ff00;
      flex-shrink: 0;
      user-select: none;
    }

    code {
      color: #e0e0e0;
      white-space: nowrap;
    }
  }
}
</style>
