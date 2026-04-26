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
  modelValue: Api.SystemManage.DictTypeSearchParams
}

interface Emits {
  (e: 'update:modelValue', value: Api.SystemManage.DictTypeSearchParams): void
  (e: 'search', params: Api.SystemManage.DictTypeSearchParams): void
  (e: 'reset'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const searchBarRef = ref()

const formData = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

const rules = {}

const statusOptions = ref([
  { label: '启用', value: 1 },
  { label: '禁用', value: 0 }
])

const formItems = computed(() => [
  {
    label: '字典名称',
    key: 'dictName',
    type: 'input',
    placeholder: '请输入字典名称',
    clearable: true
  },
  {
    label: '字典类型',
    key: 'dictType',
    type: 'input',
    placeholder: '请输入字典类型',
    clearable: true
  },
  {
    label: '状态',
    key: 'status',
    type: 'select',
    props: {
      placeholder: '请选择状态',
      options: statusOptions.value,
      clearable: true
    }
  }
])

const handleReset = () => {
  emit('reset')
}

const handleSearch = async (params: Api.SystemManage.DictTypeSearchParams) => {
  await searchBarRef.value.validate()
  emit('search', params)
}
</script>
