<template>
  <div class="file-tree-sidebar" :class="{ collapsed }">
    <div v-show="!collapsed" class="file-tree-content-wrapper">
      <slot />
    </div>
    <div class="sidebar-collapse-btn" @click="$emit('update:collapsed', !collapsed)">
      <NuistSvgIcon
        :icon="collapsed ? 'ri:arrow-right-wide-fill' : 'ri:arrow-left-wide-fill'"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'

defineProps<{
  collapsed: boolean
}>()

defineEmits<{
  'update:collapsed': [value: boolean]
}>()
</script>

<style scoped lang="scss">
.file-tree-sidebar {
  position: relative;
  display: flex;
  flex-shrink: 0;
  height: 100%;
  background: var(--default-box-color);
  border-right: 1px solid var(--nuist-border-color);
  transition: width 0.25s;

  &:not(.collapsed) {
    width: 220px;
  }

  &.collapsed {
    width: 0;
    border-right: none;
  }

  &:hover {
    .sidebar-collapse-btn {
      opacity: 1;
    }
  }
}

.file-tree-content-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.sidebar-collapse-btn {
  position: absolute;
  top: 50%;
  right: -11px;
  z-index: 10;
  width: 11px;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--default-box-color);
  border: 1px solid var(--nuist-border-color);
  border-left: none;
  border-radius: 0 15px 15px 0;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s;
  transform: translateY(-50%);

  &:hover {
    .nuist-svg-icon {
      color: var(--nuist-gray-800) !important;
    }
  }

  .nuist-svg-icon {
    position: absolute;
    left: -4px;
    font-size: 14px;
    color: var(--nuist-gray-500);
    transition: color 0.3s;
  }
}
</style>
