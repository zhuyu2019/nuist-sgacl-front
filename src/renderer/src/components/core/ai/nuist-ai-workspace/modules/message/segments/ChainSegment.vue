<template>
  <div
    class="chain-segment"
    :class="[
      `dot-${dotColor}`,
      {
        'is-branch': branch,
        'is-first': first,
        'is-last': last,
        dotless: dotless
      }
    ]"
  >
    <div class="chain-content">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  dotColor?: 'blue' | 'yellow' | 'orange' | 'green' | 'red' | 'gray'
  branch?: boolean
  dotless?: boolean
  first?: boolean
  last?: boolean
}>()
</script>

<style scoped>
.chain-segment {
  --chain-dot-top: 10px;
  --chain-strip-color: rgba(148, 163, 184, 0.24);
  position: relative;
  box-sizing: border-box;
  width: 100%;
  padding-left: 16px;
  margin: 0 0 10px;
}
.chain-content {
  width: 100%;
}
.chain-segment::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 3px;
  width: 6px;
  border-radius: 4px;
  background: var(--chain-strip-color);
}
.chain-segment.is-branch:last-child::before {
  width: 6px;
  height: auto;
  background: var(--chain-strip-color);
  border: 0;
  border-radius: 4px;
}
.chain-segment.dot-blue {
  --chain-strip-color: rgba(45, 190, 190, 0.28);
}
.chain-segment.dot-orange {
  --chain-strip-color: rgba(245, 151, 64, 0.28);
}
.chain-segment.dot-yellow {
  --chain-strip-color: rgba(235, 200, 45, 0.28);
}
.chain-segment.dot-green {
  --chain-strip-color: rgba(80, 190, 120, 0.26);
}
.chain-segment.dot-red {
  --chain-strip-color: rgba(230, 80, 80, 0.32);
}
.chain-segment.dot-gray {
  --chain-strip-color: rgba(148, 163, 184, 0.24);
}
.chain-segment.dotless::before {
  display: none;
}
.chain-segment:last-child {
  margin-bottom: 0;
}
</style>
