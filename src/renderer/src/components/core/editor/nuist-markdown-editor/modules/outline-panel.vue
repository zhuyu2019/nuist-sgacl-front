<template>
  <div class="outline-panel">
    <ElScrollbar class="outline-content">
      <div v-if="headings.length === 0" class="outline-empty">暂无标题</div>
      <div
        v-for="(heading, index) in headings"
        :key="index"
        class="outline-item"
        :class="{ active: activeIndex === index }"
        :style="{ paddingLeft: (heading.level - 1) * 12 + 12 + 'px' }"
        @click="handleClick(heading, index)"
      >
        <span class="outline-marker">{{ heading.marker }}</span>
        <span class="outline-text">{{ heading.text }}</span>
      </div>
    </ElScrollbar>
  </div>
</template>

<script setup lang="ts">
interface Heading {
  level: number
  text: string
  marker: string
  line: number
}

interface Props {
  content?: string
}

interface Emits {
  (e: 'navigate', heading: Heading): void
}

const props = withDefaults(defineProps<Props>(), {
  content: ''
})

const emit = defineEmits<Emits>()

const activeIndex = ref(-1)

const headings = computed<Heading[]>(() => {
  if (!props.content) return []

  const result: Heading[] = []
  const lines = props.content.split('\n')

  lines.forEach((line, index) => {
    const match = line.match(/^(#{1,6})\s+(.+)$/m)
    if (match) {
      result.push({
        level: match[1].length,
        text: match[2].trim(),
        marker: 'H' + match[1].length,
        line: index
      })
    }
  })

  return result
})

const handleClick = (heading: Heading, index: number) => {
  activeIndex.value = index
  emit('navigate', heading)
}

const setActiveByLine = (line: number) => {
  let index = -1
  for (let i = 0; i < headings.value.length; i++) {
    if (headings.value[i].line <= line) {
      index = i
    } else {
      break
    }
  }
  activeIndex.value = index
}

defineExpose({ headings, setActiveByLine })
</script>

<style scoped lang="scss">
@use '../styles/outline-panel.scss';
</style>
