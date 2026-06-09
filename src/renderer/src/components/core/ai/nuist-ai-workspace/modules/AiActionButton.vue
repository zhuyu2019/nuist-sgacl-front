<template>
  <NuistActionButton
    :icon="icon"
    :text="text"
    :size="size"
    :icon-size="iconSize"
    :type="type"
    :bordered="bordered"
    :shape="shape"
    :radius="radius"
    :active="active"
    @click="$emit('click', $event)"
  />
</template>

<script setup lang="ts">
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'

defineOptions({ name: 'AiActionButton' })

withDefaults(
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
  click: [event: MouseEvent]
}>()
</script>
