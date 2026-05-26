<template>
  <div class="chain-segment" :class="[`dot-${dotColor}`, { 'is-branch': branch, 'dotless': dotless }]">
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
  position: relative;
  box-sizing: border-box;
  width: 100%;
  padding-left: 16px;
  margin: 0;
}
.chain-content {
  width: 100%;
}
.chain-segment::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: -8px;
  left: 5px;
  width: 1.5px;
  background: var(--nuist-gray-200, #e8edf5);
}
.chain-segment::after {
  content: '';
  position: absolute;
  top: 10px;
  left: 2px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--el-color-primary);
  z-index: 1;
}
.chain-segment.is-branch:first-child::before {
  top: 10px;
}
.chain-segment.is-branch:last-child::before {
  width: 16px;
  background: none;
  border-bottom: 1.5px solid var(--nuist-gray-200, #e8edf5);
  border-left: 1.5px solid var(--nuist-gray-200, #e8edf5);
  border-bottom-left-radius: 6px;
  height: 13px;
}
.chain-segment.is-branch:last-child::before {
  width: 16px;
  background: none;
  border-bottom: 1.5px solid var(--nuist-gray-200, #e8edf5);
  border-left: 1.5px solid var(--nuist-gray-200, #e8edf5);
  border-bottom-left-radius: 6px;
  height: 13px;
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
  height: 13px;
}

</style>
