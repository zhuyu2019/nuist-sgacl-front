<template>
  <div>
    <CardStats />

    <ElRow :gutter="20">
      <ElCol :sm="24" :md="24" :lg="12">
        <StudyTrend />
      </ElCol>
      <ElCol :sm="24" :md="12" :lg="6">
        <StudyTypePie />
      </ElCol>
      <ElCol :sm="24" :md="12" :lg="6">
        <StudyOverview />
      </ElCol>
    </ElRow>

    <ElRow :gutter="20">
      <ElCol :sm="24" :md="12" :lg="10">
        <RecentRecords />
      </ElCol>
      <ElCol :sm="24" :md="12" :lg="6">
        <TodayTodo />
      </ElCol>
      <ElCol :sm="24" :md="24" :lg="8">
        <MonthTodo />
      </ElCol>
    </ElRow>
  </div>
</template>

<script setup lang="ts">
import CardStats from './modules/card-stats.vue'
import StudyTrend from './modules/study-trend.vue'
import StudyTypePie from './modules/study-type-pie.vue'
import TodayTodo from './modules/today-todo.vue'
import RecentRecords from './modules/recent-records.vue'
import StudyOverview from './modules/study-overview.vue'
import MonthTodo from './modules/month-todo.vue'

defineOptions({ name: 'StudyStats' })
</script>
