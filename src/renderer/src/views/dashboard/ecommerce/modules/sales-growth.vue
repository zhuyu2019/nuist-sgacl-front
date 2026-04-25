<template>
  <div class="nuist-card p-5 pt-3.5 mb-5 h-46 max-sm:mb-4">
    <div class="nuist-card-header">
      <div class="title">
        <h4 class="text-2xl">
          <span>12%</span>
          <NuistSvgIcon icon="ri:arrow-right-up-line" class="text-success text-lg ml-1" />
        </h4>
        <p>增长</p>
      </div>
    </div>

    <NuistLineChart
      :showAreaColor="true"
      :showAxisLabel="false"
      :showAxisLine="false"
      :showSplitLine="false"
      :data="[50, 85, 65, 95, 75, 130, 180]"
      barWidth="16px"
      height="5rem"
    />
  </div>
</template>
