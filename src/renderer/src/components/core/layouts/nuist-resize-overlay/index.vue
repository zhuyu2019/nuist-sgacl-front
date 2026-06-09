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
let hideTimer: number | null = null
let ignoreResizeUntil = 0

const clearHideTimer = () => {
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer)
    hideTimer = null
  }
}

const hideOverlay = () => {
  clearHideTimer()
  visible.value = false
}

const handleFullscreenChange = () => {
  ignoreResizeUntil = Date.now() + 1200
  hideOverlay()
}

onMounted(() => {
  window.api?.onWindowResizing(() => {
    if (Date.now() < ignoreResizeUntil) return
    if (document.fullscreenElement) return
    visible.value = true
    clearHideTimer()
    hideTimer = window.setTimeout(() => {
      visible.value = false
      hideTimer = null
    }, 800)
  })

  window.api?.onWindowResized(() => {
    if (Date.now() < ignoreResizeUntil) {
      hideOverlay()
      return
    }
    if (document.fullscreenElement) return
    hideOverlay()
  })

  document.addEventListener('fullscreenchange', handleFullscreenChange)
})

onUnmounted(() => {
  clearHideTimer()
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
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
