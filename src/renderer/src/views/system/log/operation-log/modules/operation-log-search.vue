<!-- 操作日志搜索栏 -->
<template>
  <NuistSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    label-width="95px"
    @reset="handleReset"
    @search="handleSearch"
  />
</template>

<script setup lang="ts">
interface Props {
  modelValue: Partial<Api.Log.OperationLogSearchParams>
}
interface Emits {
  (e: 'update:modelValue', value: Partial<Api.Log.OperationLogSearchParams>): void
  (e: 'search', params: Partial<Api.Log.OperationLogSearchParams>): void
  (e: 'reset'): void
}
const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const searchBarRef = ref()
const formData = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

// 表单配置
const formItems = computed(() => [
  {
    label: '操作人',
    key: 'username',
    type: 'input',
    placeholder: '请输入操作人',
    clearable: true
  },
  {
    label: 'HTTP 方法',
    key: 'method',
    type: 'select',
    props: {
      placeholder: '请选择方法',
      clearable: true,
      options: [
        { label: 'POST', value: 'POST' },
        { label: 'PUT', value: 'PUT' },
        { label: 'DELETE', value: 'DELETE' }
      ]
    }
  },
  {
    label: '资源名',
    key: 'resource',
    type: 'input',
    placeholder: '请输入资源名',
    clearable: true
  },
  {
    label: '结果',
    key: 'result',
    type: 'select',
    props: {
      placeholder: '请选择结果',
      clearable: true,
      options: [
        { label: '成功', value: 1 },
        { label: '失败', value: 0 }
      ]
    }
  },
  {
    label: '日期范围',
    key: 'datetimerange',
    type: 'datetime',
    props: {
      type: 'datetimerange',
      valueFormat: 'YYYY-MM-DD HH:mm:ss',
      rangeSeparator: '至',
      startPlaceholder: '开始日期',
      endPlaceholder: '结束日期'
    }
  }
])

function handleReset() {
  emit('reset')
}

async function handleSearch(params: Partial<Api.Log.OperationLogSearchParams>) {
  emit('search', params)
}
</script>
