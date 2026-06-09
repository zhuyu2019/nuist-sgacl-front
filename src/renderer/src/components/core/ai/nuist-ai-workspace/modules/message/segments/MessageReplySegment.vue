<template>
  <div class="answer-segment">
    <div class="answer-bubble message-markdown">
      <AiProgressiveMarkdown
        :content="content"
        :final="final"
        :streaming="streaming"
        :custom-id="customId"
        :custom-html-tags="customHtmlTags"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import AiProgressiveMarkdown from '../markdown/AiProgressiveMarkdown.vue'

defineOptions({ name: 'MessageReplySegment' })

withDefaults(
  defineProps<{
    content: string
    final: boolean
    streaming: boolean
    customId?: string
    customHtmlTags?: readonly string[]
  }>(),
  {
    customHtmlTags: () => ['citation-ref']
  }
)
</script>

<style scoped lang="scss">
.answer-segment {
  width: 100%;
  margin-bottom: 0;
}

.answer-bubble {
  box-sizing: border-box;
  width: 100%;
  padding: 5px 4px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  word-break: break-word;
}
</style>
