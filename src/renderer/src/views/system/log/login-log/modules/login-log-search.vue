<!-- 登录日志搜索栏 -->
<template>
  <NuistSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    @reset="handleReset"
    @search="handleSearch"
  />
</template>

<script setup lang="ts">
interface Props {
  modelValue: Partial<Api.Log.LoginLogSearchParams>
}
interface Emits {
  (e: 'update:modelValue', value: Partial<Api.Log.LoginLogSearchParams>): void
  (e: 'search', params: Partial<Api.Log.LoginLogSearchParams>): void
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
    label: '用户名',
    key: 'username',
    type: 'input',
    placeholder: '请输入用户名',
    clearable: true
  },
  {
    label: 'IP 地址',
    key: 'ipAddress',
    type: 'input',
    placeholder: '请输入 IP 地址',
    clearable: true
  },
  {
    label: '状态',
    key: 'status',
    type: 'select',
    props: {
      placeholder: '请选择状态',
      clearable: true,
      options: [
        { label: '成功', value: 1 },
        { label: '失败', value: 2 }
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

async function handleSearch(params: Partial<Api.Log.LoginLogSearchParams>) {
  emit('search', params)
}
</script>
