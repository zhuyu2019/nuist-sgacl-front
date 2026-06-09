<!-- 图标组件 -->
<template>
  <Icon v-if="icon" :icon="icon" v-bind="bindAttrs" class="nuist-svg-icon inline" />
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'

defineOptions({ name: 'NuistSvgIcon', inheritAttrs: false })

interface Props {
  /** Iconify icon name */
  icon?: string
  /** 图标尺寸 */
  size?: number | string
}

const props = defineProps<Props>()

const attrs = useAttrs()

const normalizedSize = computed(() => {
  if (props.size === undefined || props.size === null || props.size === '') return undefined
  return typeof props.size === 'number' ? `${props.size}px` : props.size
})

const bindAttrs = computed(() => ({
  ...attrs,
  width: normalizedSize.value,
  height: normalizedSize.value
}))
</script>
