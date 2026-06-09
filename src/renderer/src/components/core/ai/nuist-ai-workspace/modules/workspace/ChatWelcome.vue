<template>
  <div class="chat-welcome">
    <div class="welcome-content">
      <NuistSvgIcon icon="ri:robot-line" :size="56" class="welcome-icon" />
      <h2 class="welcome-title">AI 助手</h2>
      <p class="welcome-desc">有什么我可以帮助你的？试试以下建议</p>

      <div class="suggestion-grid">
        <div
          v-for="suggestion in suggestions"
          :key="suggestion.text"
          class="suggestion-card"
          @click="$emit('select', suggestion.text)"
        >
          <NuistSvgIcon :icon="suggestion.icon" :size="22" />
          <span>{{ suggestion.text }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'ChatWelcome' })

defineEmits<{
  select: [text: string]
}>()

const suggestions = [
  { icon: 'ri:code-line', text: '帮我写一段 Python 代码' },
  { icon: 'ri:article-line', text: '帮我写一篇文章大纲' },
  { icon: 'ri:question-line', text: '解释什么是机器学习' },
  { icon: 'ri:translate-2', text: '翻译一段英文为中文' }
]
</script>

<style scoped lang="scss">
.chat-welcome {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;

  .welcome-content {
    text-align: center;
    max-width: 480px;

    .welcome-icon {
      color: var(--el-color-primary);
      margin-bottom: 16px;
    }

    .welcome-title {
      font-size: 24px;
      font-weight: 600;
      margin-bottom: 8px;
      color: var(--el-text-color-primary);
    }

    .welcome-desc {
      font-size: 14px;
      color: var(--el-text-color-secondary);
      margin-bottom: 32px;
    }

    .suggestion-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;

      .suggestion-card {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 14px 16px;
        border: 1px solid var(--el-border-color-light);
        border-radius: 10px;
        cursor: pointer;
        transition: all 0.2s;
        font-size: 13px;
        color: var(--el-text-color-regular);

        &:hover {
          border-color: var(--el-color-primary);
          background: var(--el-color-primary-light-9);
          color: var(--el-color-primary);
        }
      }
    }
  }
}
</style>
