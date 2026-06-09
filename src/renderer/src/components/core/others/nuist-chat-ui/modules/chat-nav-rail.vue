<template>
  <div class="chat-nav-rail">
    <div class="rail-top">
      <button
        class="rail-btn"
        :class="{ 'is-active': activeNav === 'messages' }"
        @click="emit('change', 'messages')"
      >
        <NuistSvgIcon icon="ri:message-3-line" />
      </button>
      <button
        class="rail-btn"
        :class="{ 'is-active': activeNav === 'friends' }"
        @click="emit('change', 'friends')"
      >
        <NuistSvgIcon icon="ri:user-line" />
      </button>
    </div>

    <div class="rail-bottom">
      <button class="rail-btn" @click="emit('settings')">
        <NuistSvgIcon icon="ri:settings-3-line" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  activeNav: 'messages' | 'friends'
}

defineProps<Props>()

const emit = defineEmits<{
  (e: 'change', tab: 'messages' | 'friends'): void
  (e: 'settings'): void
}>()
</script>

<style scoped lang="scss">
.chat-nav-rail {
  display: flex;
  width: 56px;
  flex-shrink: 0;
  flex-direction: column;
  justify-content: space-between;
  padding: 10px 8px 12px;
  background: #fff;
  border-right: 1px solid var(--nuist-gray-200);
}

.rail-top,
.rail-bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.rail-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--nuist-gray-700);
  cursor: pointer;
  transition: background-color 0.2s ease;

  :deep(.nuist-svg-icon) {
    font-size: 20px;
  }

  &:hover {
    background: rgb(255 255 255 / 60%);
  }

  &.is-active {
    background: color-mix(in srgb, var(--theme-color) 14%, white);
    color: var(--theme-color);
  }
}
</style>
