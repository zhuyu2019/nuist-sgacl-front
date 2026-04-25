<!-- 布局容器 -->
<template>
  <div class="app-layout">
    <aside id="app-sidebar">
      <NuistSidebarMenu />
    </aside>

    <main id="app-main">
      <div id="app-header">
        <NuistHeaderBar />
      </div>
      <ElScrollbar id="app-content" :native="false">
        <NuistPageContent />
      </ElScrollbar>
    </main>

    <div id="app-global">
      <NuistGlobalComponent />
    </div>
  </div>
</template>

<script setup lang="ts">
  defineOptions({ name: 'AppLayout' })
</script>

<style lang="scss" scoped>
  @use './style';
</style>
