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
      <div id="app-content">
        <NuistPageContent />
      </div>
    </main>

    <!-- 全局组件已在 App.vue 根级别挂载，此处不再重复 -->
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'AppLayout' })
</script>

<style lang="scss" scoped>
@use './style';
</style>
