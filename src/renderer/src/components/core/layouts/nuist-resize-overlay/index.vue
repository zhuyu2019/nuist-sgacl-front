<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="visible" class="resize-overlay"></div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
defineOptions({ name: 'NuistResizeOverlay' })

const visible = ref(false)

onMounted(() => {
  window.api?.onWindowResizing(() => {
    visible.value = true
  })

  window.api?.onWindowResized(() => {
    visible.value = false
  })
})

onUnmounted(() => {
  window.api?.removeResizeListeners()
})
</script>

<style lang="scss" scoped>
.resize-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: #fff;
}

html.dark .resize-overlay {
  background: #1a1a1a;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.1s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
