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
import { fetchGetProviderList } from '@/api/ai-chat'

interface Props {
  modelValue: Api.AiManage.ApiKeySearchParams
}
interface Emits {
  (e: 'update:modelValue', value: Api.AiManage.ApiKeySearchParams): void
  (e: 'search', params: Api.AiManage.ApiKeySearchParams): void
  (e: 'reset'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const formData = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

const providerOptions = ref<{ label: string; value: number }[]>([])

const loadProviderOptions = async () => {
  try {
    const res = await fetchGetProviderList()
    providerOptions.value = (res.records || []).map((item) => ({
      label: item.displayName || item.name,
      value: item.id
    }))
  } catch (error) {
    console.error('加载提供商列表失败:', error)
  }
}

const formItems = computed(() => [
  {
    label: 'AI提供商',
    key: 'providerId',
    type: 'select',
    props: {
      placeholder: '请选择AI提供商',
      clearable: true,
      options: providerOptions.value
    }
  },
  {
    label: '模型',
    key: 'model',
    type: 'input',
    props: {
      placeholder: '请输入模型名称',
      clearable: true
    }
  },
  {
    label: '状态',
    key: 'isDefault',
    type: 'select',
    props: {
      placeholder: '请选择状态',
      clearable: true,
      options: [
        { label: '默认', value: 1 },
        { label: '备用', value: 0 }
      ]
    }
  }
])

const handleReset = () => {
  emit('reset')
}

const handleSearch = (params: Record<string, any>) => {
  emit('search', params as Api.AiManage.ApiKeySearchParams)
}

onMounted(() => {
  loadProviderOptions()
})
</script>
