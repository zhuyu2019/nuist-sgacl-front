<template>
  <div class="nuist-markdown markstream-vue">
    <MarkdownRender :content="text" />
  </div>
</template>

<script setup lang="ts">
import MarkdownRender from 'markstream-vue'
import './styles/nuist-md-render-theme.scss'

defineProps<{ text: string }>()
</script>

<style scoped>
.nuist-markdown { line-height: 1.75; }
</style>
