<template>
  <NuistSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    :rules="rules"
    @reset="handleReset"
    @search="handleSearch"
  />
</template>

<script setup lang="ts">
interface Props {
  modelValue: Api.ProjectManage.ProjectSearchParams
}

interface Emits {
  (e: 'update:modelValue', value: Api.ProjectManage.ProjectSearchParams): void
  (e: 'search', params: Api.ProjectManage.ProjectSearchParams): void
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

const formItems = computed(() => [
  {
    label: '项目名称',
    key: 'keyword',
    type: 'input',
    placeholder: '请输入项目名称',
    clearable: true
  }
])

const handleReset = () => {
  emit('reset')
}

const handleSearch = async (params: Api.ProjectManage.ProjectSearchParams) => {
  await searchBarRef.value.validate()
  emit('search', params)
}
</script>
