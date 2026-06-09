<template>
  <span class="ai-markdown-hard-break" aria-hidden="true" />
</template>

<script setup lang="ts">
defineOptions({ name: 'AiMarkdownHardBreak' })

defineProps<{
  node: {
    type: 'hardbreak'
    raw: string
  }
  indexKey?: number | string
  customId?: string
  customHtmlTags?: readonly string[]
}>()
</script>

<style scoped>
.ai-markdown-hard-break {
  display: block;
  height: var(--ms-flow-hardbreak-y, 0.4em);
  line-height: 0;
}
</style>
