<template>
  <NuistSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    :rules="rules"
    @reset="handleReset"
    @search="handleSearch"
  >
  </NuistSearchBar>
</template>

<script setup lang="ts">
interface Props {
  modelValue: Api.PaperManage.PaperSearchParams
}
interface Emits {
  (e: 'update:modelValue', value: Api.PaperManage.PaperSearchParams): void
  (e: 'search', params: Api.PaperManage.PaperSearchParams): void
  (e: 'reset'): void
}
const props = defineProps<Props>()
const emit = defineEmits<Emits>()

// 表单数据双向绑定
const searchBarRef = ref()
const formData = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

// 校验规则
const rules = {}

// 表单配置
const formItems = computed(() => [
  {
    label: '论文标题',
    key: 'title',
    type: 'input',
    placeholder: '请输入论文标题',
    clearable: true
  },
  {
    label: '作者',
    key: 'authors',
    type: 'input',
    placeholder: '请输入作者',
    clearable: true
  },
  {
    label: '期刊',
    key: 'journal',
    type: 'input',
    placeholder: '请输入期刊',
    clearable: true
  }
])

// 事件
function handleReset() {
  emit('reset')
}

async function handleSearch(params: Api.PaperManage.PaperSearchParams) {
  await searchBarRef.value.validate()
  emit('search', params)
}
</script>
