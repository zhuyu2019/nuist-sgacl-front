<template>
  <ElDrawer v-model="visible" title="登录日志详情" :size="500">
    <template v-if="logData">
      <ElDescriptions :column="1" border>
        <ElDescriptionsItem label="用户名">{{ logData.username }}</ElDescriptionsItem>
        <ElDescriptionsItem label="登录 IP">{{ logData.ipAddress || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="User-Agent">{{ logData.userAgent || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="登录时间">{{ logData.loginTime ? new Date(logData.loginTime).toLocaleString() : '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="创建时间">{{ logData.createdAt ? new Date(logData.createdAt).toLocaleString() : '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="创建人">{{ logData.createdBy || '-' }}</ElDescriptionsItem>
      </ElDescriptions>

      <div class="mt-4">
        <div class="mb-4">
          <div class="text-sm font-bold text-g-700 mb-2">状态</div>
          <ElTag :type="logData.status === 1 ? 'success' : 'danger'" size="large">{{ logData.status === 1 ? '成功' : '失败' }}</ElTag>
        </div>

        <div v-if="logData.message">
          <div class="text-sm font-bold text-g-700 mb-2">消息</div>
          <pre class="json-block">{{ logData.message }}</pre>
        </div>
      </div>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
defineOptions({ name: 'LoginLogDrawer' })

const props = withDefaults(
  defineProps<{
    visible: boolean
    logData: Api.Log.LoginLogItem | null
  }>(),
  {
    visible: false,
    logData: null
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
}>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})
</script>

<style scoped>
.json-block {
  background-color: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  padding: 12px;
  font-size: 12px;
  line-height: 1.6;
  max-height: 240px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
