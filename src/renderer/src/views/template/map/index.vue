<template>
  <div class="page-content mb-5" element-loading-text="加载中...">
    <NuistMapChart />
  </div>
</template>

<script setup lang="ts">
  defineOptions({ name: 'TemplateMap' })

  /**
   * 异步加载地图组件
   * 减少初始加载体积
   */
  const NuistMapChart = defineAsyncComponent(
    () => import('@/components/core/charts/nuist-map-chart/index.vue')
  )
</script>
