<template>
  <button
    :class="[
      'nuist-rate-button inline-flex items-center justify-center gap-1 min-w-24 h-10 px-5 rounded-md text-sm font-medium border-none cursor-pointer select-none',
      colorClass
    ]"
    @click="handleClick"
    v-ripple
  >
    <slot />
    {{ label }}
  </button>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistRateButton' })

const props = withDefaults(
  defineProps<{
    label: string
    color?: 'danger' | 'warning' | 'primary' | 'success' | 'default'
    title?: string
  }>(),
  {
    color: 'default'
  }
)

const emit = defineEmits<{
  (e: 'click'): void
}>()

const colorClass = computed(() => {
  const map: Record<string, string> = {
    danger:
      'bg-red-50 text-red-600 hover:bg-red-100 active:bg-red-200 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30',
    warning:
      'bg-orange-50 text-orange-600 hover:bg-orange-100 active:bg-orange-200 dark:bg-orange-900/20 dark:text-orange-400 dark:hover:bg-orange-900/30',
    primary:
      'bg-blue-50 text-blue-600 hover:bg-blue-100 active:bg-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/30',
    success:
      'bg-green-50 text-green-600 hover:bg-green-100 active:bg-green-200 dark:bg-green-900/20 dark:text-green-400 dark:hover:bg-green-900/30',
    default:
      'bg-gray-50 text-gray-600 hover:bg-gray-100 active:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
  }
  return map[props.color] || map.default
})

const handleClick = (e: MouseEvent) => {
  emit('click')
}
</script>

<style scoped>
.nuist-rate-button {
  transition: all 0.15s ease;
  position: relative;
  overflow: hidden;
}

.nuist-rate-button:active {
  transform: scale(0.96);
}
</style>
