<template>
  <button
    class="ai-action-btn"
    :class="[
      `ai-action-btn--${type}`,
      { 'ai-action-btn--bordered': bordered },
      `ai-action-btn--${shape}`,
      { 'ai-action-btn--has-text': text },
      { 'ai-action-btn--active': active }
    ]"
    :style="btnStyle"
    @click="$emit('click', $event)"
  >
    <NuistSvgIcon v-if="icon" :icon="icon" :size="iconSize" />
    <span v-if="text" class="btn-text">{{ text }}</span>
  </button>
</template>

<script setup lang="ts">
defineOptions({ name: 'AiActionButton' })

const props = withDefaults(
  defineProps<{
    icon?: string
    text?: string
    size?: number
    iconSize?: number
    type?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'
    bordered?: boolean
    shape?: 'circle' | 'square' | 'rounded'
    radius?: number
    active?: boolean
  }>(),
  {
    size: 32,
    iconSize: 16,
    type: 'default',
    bordered: true,
    shape: 'circle',
    radius: 6,
    active: false
  }
)

defineEmits<{
  click: []
}>()

const btnStyle = computed(() => {
  const style: Record<string, string> = {
    height: props.size + 'px'
  }

  if (!props.text) {
    style.width = props.size + 'px'
  }

  if (props.shape === 'rounded') {
    style.borderRadius = props.radius + 'px'
  } else if (props.shape === 'square') {
    style.borderRadius = '0'
  }

  return style
})
</script>

<style scoped lang="scss">
.ai-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: none;
  background: transparent;
  color: var(--el-text-color-placeholder);
  cursor: pointer;
  transition: all 0.2s;
  padding: 4px;

  &:active {
    transform: scale(0.95);
  }

  .btn-text {
    font-size: 13px;
    white-space: nowrap;
  }

  &--circle {
    border-radius: 50%;
  }

  &--has-text {
    padding: 4px 12px;
  }

  &--bordered {
    border: 1px solid var(--el-border-color);

    &:hover {
      border-color: var(--el-border-color-darker);
      background: var(--el-fill-color);
    }
  }

  &:not(.ai-action-btn--bordered) {
    &:hover {
      background: var(--el-fill-color-light);
    }
  }

  &--active {
    &.ai-action-btn--bordered {
      border-color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
    }

    &:not(.ai-action-btn--bordered) {
      background: var(--el-color-primary-light-9);
    }
  }

  &--primary {
    color: var(--el-color-primary);

    &.ai-action-btn--bordered {
      border-color: var(--el-color-primary-light-5);

      &:hover {
        border-color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);
      }

      &.ai-action-btn--active {
        border-color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);
      }
    }

    &:not(.ai-action-btn--bordered) {
      &:hover {
        background: var(--el-color-primary-light-9);
      }

      &.ai-action-btn--active {
        background: var(--el-color-primary-light-9);
      }
    }
  }

  &--success {
    color: var(--el-color-success);

    &.ai-action-btn--bordered {
      border-color: var(--el-color-success-light-5);

      &:hover {
        border-color: var(--el-color-success);
        background: var(--el-color-success-light-9);
      }

      &.ai-action-btn--active {
        border-color: var(--el-color-success);
        background: var(--el-color-success-light-9);
      }
    }

    &:not(.ai-action-btn--bordered) {
      &:hover {
        background: var(--el-color-success-light-9);
      }

      &.ai-action-btn--active {
        background: var(--el-color-success-light-9);
      }
    }
  }

  &--warning {
    color: var(--el-color-warning);

    &.ai-action-btn--bordered {
      border-color: var(--el-color-warning-light-5);

      &:hover {
        border-color: var(--el-color-warning);
        background: var(--el-color-warning-light-9);
      }

      &.ai-action-btn--active {
        border-color: var(--el-color-warning);
        background: var(--el-color-warning-light-9);
      }
    }

    &:not(.ai-action-btn--bordered) {
      &:hover {
        background: var(--el-color-warning-light-9);
      }

      &.ai-action-btn--active {
        background: var(--el-color-warning-light-9);
      }
    }
  }

  &--danger {
    color: var(--el-color-danger);

    &.ai-action-btn--bordered {
      border-color: var(--el-color-danger-light-5);

      &:hover {
        border-color: var(--el-color-danger);
        background: var(--el-color-danger-light-9);
      }

      &.ai-action-btn--active {
        border-color: var(--el-color-danger);
        background: var(--el-color-danger-light-9);
      }
    }

    &:not(.ai-action-btn--bordered) {
      &:hover {
        background: var(--el-color-danger-light-9);
      }

      &.ai-action-btn--active {
        background: var(--el-color-danger-light-9);
      }
    }
  }

  &--info {
    color: var(--el-color-info);

    &.ai-action-btn--bordered {
      border-color: var(--el-color-info-light-5);

      &:hover {
        border-color: var(--el-color-info);
        background: var(--el-color-info-light-9);
      }

      &.ai-action-btn--active {
        border-color: var(--el-color-info);
        background: var(--el-color-info-light-9);
      }
    }

    &:not(.ai-action-btn--bordered) {
      &:hover {
        background: var(--el-color-info-light-9);
      }

      &.ai-action-btn--active {
        background: var(--el-color-info-light-9);
      }
    }
  }
}
</style>
