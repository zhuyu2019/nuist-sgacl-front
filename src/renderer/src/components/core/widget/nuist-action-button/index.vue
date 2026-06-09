<template>
  <button
    class="nuist-action-btn"
    :class="[
      `nuist-action-btn--${type}`,
      { 'nuist-action-btn--bordered': bordered },
      `nuist-action-btn--${shape}`,
      { 'nuist-action-btn--has-text': text },
      { 'nuist-action-btn--active': active },
      { 'nuist-action-btn--disabled': disabled }
    ]"
    :style="btnStyle"
    :disabled="disabled"
    @click="$emit('click', $event)"
  >
    <NuistSvgIcon v-if="icon" :icon="icon" :size="iconSize" />
    <span v-if="text" class="btn-text">{{ text }}</span>
  </button>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistActionButton' })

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
    disabled?: boolean
  }>(),
  {
    size: 32,
    iconSize: 16,
    type: 'default',
    bordered: true,
    shape: 'circle',
    radius: 6,
    active: false,
    disabled: false
  }
)

defineEmits<{
  click: [event: MouseEvent]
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
.nuist-action-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 4px;
  color: var(--el-text-color-placeholder);
  cursor: pointer;
  background: transparent;
  border: none;
  transition: all 0.2s;

  &:disabled {
    cursor: not-allowed;
  }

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

  &:not(.nuist-action-btn--bordered) {
    &:hover {
      background: var(--el-fill-color-light);
    }
  }

  &--active {
    &.nuist-action-btn--bordered {
      border-color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
    }

    &:not(.nuist-action-btn--bordered) {
      background: var(--el-color-primary-light-9);
    }
  }

  &--disabled {
    opacity: 0.55;
    pointer-events: none;
  }

  &--primary {
    color: var(--el-color-primary);

    &.nuist-action-btn--bordered {
      border-color: var(--el-color-primary-light-5);

      &:hover {
        border-color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);
      }

      &.nuist-action-btn--active {
        border-color: var(--el-color-primary);
        background: var(--el-color-primary-light-9);
      }
    }

    &:not(.nuist-action-btn--bordered) {
      &:hover {
        background: var(--el-color-primary-light-9);
      }

      &.nuist-action-btn--active {
        background: var(--el-color-primary-light-9);
      }
    }
  }

  &--success {
    color: var(--el-color-success);

    &.nuist-action-btn--bordered {
      border-color: var(--el-color-success-light-5);

      &:hover {
        border-color: var(--el-color-success);
        background: var(--el-color-success-light-9);
      }

      &.nuist-action-btn--active {
        border-color: var(--el-color-success);
        background: var(--el-color-success-light-9);
      }
    }

    &:not(.nuist-action-btn--bordered) {
      &:hover {
        background: var(--el-color-success-light-9);
      }

      &.nuist-action-btn--active {
        background: var(--el-color-success-light-9);
      }
    }
  }

  &--warning {
    color: var(--el-color-warning);

    &.nuist-action-btn--bordered {
      border-color: var(--el-color-warning-light-5);

      &:hover {
        border-color: var(--el-color-warning);
        background: var(--el-color-warning-light-9);
      }

      &.nuist-action-btn--active {
        border-color: var(--el-color-warning);
        background: var(--el-color-warning-light-9);
      }
    }

    &:not(.nuist-action-btn--bordered) {
      &:hover {
        background: var(--el-color-warning-light-9);
      }

      &.nuist-action-btn--active {
        background: var(--el-color-warning-light-9);
      }
    }
  }

  &--danger {
    color: var(--el-color-danger);

    &.nuist-action-btn--bordered {
      border-color: var(--el-color-danger-light-5);

      &:hover {
        border-color: var(--el-color-danger);
        background: var(--el-color-danger-light-9);
      }

      &.nuist-action-btn--active {
        border-color: var(--el-color-danger);
        background: var(--el-color-danger-light-9);
      }
    }

    &:not(.nuist-action-btn--bordered) {
      &:hover {
        background: var(--el-color-danger-light-9);
      }

      &.nuist-action-btn--active {
        background: var(--el-color-danger-light-9);
      }
    }
  }

  &--info {
    color: var(--el-color-info);

    &.nuist-action-btn--bordered {
      border-color: var(--el-color-info-light-5);

      &:hover {
        border-color: var(--el-color-info);
        background: var(--el-color-info-light-9);
      }

      &.nuist-action-btn--active {
        border-color: var(--el-color-info);
        background: var(--el-color-info-light-9);
      }
    }

    &:not(.nuist-action-btn--bordered) {
      &:hover {
        background: var(--el-color-info-light-9);
      }

      &.nuist-action-btn--active {
        background: var(--el-color-info-light-9);
      }
    }
  }
}
</style>
