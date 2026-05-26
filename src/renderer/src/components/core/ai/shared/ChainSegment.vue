<template>
  <div
    class="chain-segment"
    :class="[`dot-${dotColor}`, { 'is-branch': branch, dotless: dotless }]"
  >
    <div class="chain-content">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  dotColor?: 'blue' | 'yellow'
  branch?: boolean
  dotless?: boolean
}>()
</script>

<style scoped>
.chain-segment {
  --chain-dot-top: 10px;
  position: relative;
  box-sizing: border-box;
  width: 100%;
  padding-left: 16px;
  margin: 0;
}
.chain-content {
  width: calc(100% - 10px);
}
.chain-segment::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: -4px;
  left: 5px;
  width: 1.5px;
  background: var(--nuist-gray-200, #e8edf5);
}
.chain-segment::after {
  content: '';
  position: absolute;
  top: var(--chain-dot-top);
  left: 2px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--el-color-primary);
  z-index: 1;
}
.chain-segment:first-child::before,
.chain-segment.is-branch:first-child::before {
  top: calc(var(--chain-dot-top) + 3px);
}
.chain-segment.is-branch:last-child::before {
  width: 16px;
  background: none;
  border-bottom: 1.5px solid var(--nuist-gray-200, #e8edf5);
  border-left: 1.5px solid var(--nuist-gray-200, #e8edf5);
  border-bottom-left-radius: 6px;
  height: calc(var(--chain-dot-top) + 3px);
}
.chain-segment.dot-yellow::after {
  background: var(--el-color-warning);
}
.chain-segment.dotless::after {
  display: none;
}
.chain-segment.dotless::before {
  display: none;
}
.chain-segment:last-child::before {
  bottom: auto;
  height: calc(var(--chain-dot-top) + 3px);
}
</style>
