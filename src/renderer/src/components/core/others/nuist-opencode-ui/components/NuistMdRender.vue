<template>
  <div class="nuist-markdown markstream-vue">
    <MarkdownRender :content="text" />
  </div>
</template>

<script setup lang="ts">
import MarkdownRender from 'markstream-vue'

defineProps<{ text: string }>()
</script>

<style scoped>
.nuist-markdown { line-height: 1.6; }
.nuist-markdown :deep(p) { margin: 4px 0; white-space: pre-wrap; word-break: break-word; }
</style>
