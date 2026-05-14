<template>
  <ElDrawer v-model="visible" title="操作日志详情" :size="600">
    <template v-if="logData">
      <ElDescriptions :column="1" border>
        <ElDescriptionsItem label="操作人">{{ logData.username }}</ElDescriptionsItem>
        <ElDescriptionsItem label="操作类型">{{ logData.action || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="资源名">{{ logData.resource || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="资源 ID">{{ logData.resourceId || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="请求路径">{{ logData.path || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="HTTP 方法">
          <ElTag>{{ logData.method }}</ElTag>
        </ElDescriptionsItem>
        <ElDescriptionsItem label="状态码">{{ logData.statusCode ?? '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="耗时">{{ logData.durationMs ? logData.durationMs + 'ms' : '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="操作 IP">{{ logData.ipAddress || '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="操作时间">{{ logData.createdAt ? new Date(logData.createdAt).toLocaleString() : '-' }}</ElDescriptionsItem>
        <ElDescriptionsItem label="创建人">{{ logData.createdBy || '-' }}</ElDescriptionsItem>
      </ElDescriptions>

      <div class="mt-4">
        <div v-if="logData.queryParams" class="mb-4">
          <div class="text-sm font-bold text-g-700 mb-2">请求参数</div>
          <pre class="json-block">{{ formatJson(logData.queryParams) }}</pre>
        </div>

        <div v-if="logData.body" class="mb-4">
          <div class="text-sm font-bold text-g-700 mb-2">请求体</div>
          <pre class="json-block">{{ formatJson(logData.body) }}</pre>
        </div>

        <div v-if="logData.responseBody">
          <div class="text-sm font-bold text-g-700 mb-2">响应结果</div>
          <pre class="json-block">{{ formatJson(logData.responseBody) }}</pre>
        </div>
        <div v-else>
          <div class="text-sm font-bold text-g-700 mb-2">结果</div>
          <ElTag :type="logData.result === 1 ? 'success' : 'danger'" size="large">{{ logData.result === 1 ? '成功' : '失败' }}</ElTag>
        </div>
      </div>
    </template>
  </ElDrawer>
</template>

<script setup lang="ts">
defineOptions({ name: 'OperationLogDrawer' })

const props = withDefaults(
  defineProps<{
    visible: boolean
    logData: Api.Log.OperationLogItem | null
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

const formatJson = (str: string) => {
  try {
    return JSON.stringify(JSON.parse(str), null, 2)
  } catch {
    return str
  }
}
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
