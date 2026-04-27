<template>
  <NuistSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    :rules="rules"
    label-width="60px"
    :button-left-limit="0"
    @reset="handleReset"
    @search="handleSearch"
  >
  </NuistSearchBar>
</template>

<script setup lang="ts">
interface Props {
  modelValue: Api.NoteManage.NotebookSearchParams
}

interface Emits {
  (e: 'update:modelValue', value: Props['modelValue']): void
  (e: 'search', params: Props['modelValue']): void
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
    label: '名称',
    key: 'name',
    type: 'input',
    placeholder: '请输入笔记库名称',
    clearable: true
  }
])

function handleReset() {
  emit('reset')
}

async function handleSearch(params: Api.NoteManage.NotebookSearchParams) {
  await searchBarRef.value.validate()
  emit('search', params)
}
</script>
