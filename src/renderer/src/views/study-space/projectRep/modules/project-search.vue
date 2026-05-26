<template>
  <NuistSearchBar
    ref="searchBarRef"
    v-model="formData"
    :items="formItems"
    :rules="rules"
    label-width="80px"
    :button-left-limit="0"
    @reset="handleReset"
    @search="handleSearch"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

interface ProjectSearchParams {
  keyword?: string
  page?: number
  pageSize?: number
}

interface Props {
  modelValue: ProjectSearchParams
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
    label: '项目名称',
    key: 'keyword',
    type: 'input',
    placeholder: '请输入项目名称',
    clearable: true
  }
])

function handleReset(): void {
  emit('reset')
}

async function handleSearch(params: Record<string, unknown>): Promise<void> {
  await searchBarRef.value.validate()
  emit('search', params as ProjectSearchParams)
}
</script>
