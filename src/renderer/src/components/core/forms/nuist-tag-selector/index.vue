<template>
  <ElSelect
    v-model="selectedTagIds"
    multiple
    filterable
    allow-create
    default-first-option
    :reserve-keyword="false"
    placeholder="选择或创建标签"
    :loading="loading"
    @create="handleCreateTag"
  >
    <template #tag="{ option }">
      <ElTag
        :color="getTagColor(option.value)"
        effect="dark"
        closable
        @close="removeTag(option.value)"
        class="mr-1"
      >
        {{ option.label }}
      </ElTag>
    </template>

    <ElOption
      v-for="tag in tags"
      :key="tag.id"
      :label="tag.name"
      :value="tag.id"
    >
      <div class="flex items-center gap-2">
        <span
          class="w-3 h-3 rounded-full flex-shrink-0"
          :style="{ backgroundColor: tag.color }"
        ></span>
        <span>{{ tag.name }}</span>
      </div>
    </ElOption>
  </ElSelect>
</template>

<script setup lang="ts">
import { fetchGetTagList, fetchCreateTag } from '@/api/tag-manage'
import { ElMessage } from 'element-plus'

interface Props {
  modelValue: string[]
}

interface Emits {
  (e: 'update:modelValue', value: string[]): void
  (e: 'change', value: string[]): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const tags = ref<Api.TagManage.TagListItem[]>([])
const loading = ref(false)

const selectedTagIds = computed({
  get: () => props.modelValue,
  set: (val) => {
    emit('update:modelValue', val)
    emit('change', val)
  }
})

const tagColorMap = computed(() => {
  const map: Record<string, string> = {}
  tags.value.forEach((tag) => {
    map[tag.id] = tag.color
  })
  return map
})

const getTagColor = (tagId: string) => {
  return tagColorMap.value[tagId] || '#409EFF'
}

const loadTags = async () => {
  loading.value = true
  try {
    const res = await fetchGetTagList()
    tags.value = res.records || []
  } catch (error) {
    console.error('加载标签失败:', error)
  } finally {
    loading.value = false
  }
}

const handleCreateTag = async (name: string) => {
  if (!name.trim()) return

  const existing = tags.value.find(
    (t) => t.name.toLowerCase() === name.trim().toLowerCase()
  )
  if (existing) {
    if (!selectedTagIds.value.includes(existing.id)) {
      selectedTagIds.value = [...selectedTagIds.value, existing.id]
    }
    return
  }

  try {
    const newTag = await fetchCreateTag({
      name: name.trim(),
      color: getRandomColor()
    })
    tags.value.push(newTag)
    selectedTagIds.value = [...selectedTagIds.value, newTag.id]
    ElMessage.success(`标签 "${name}" 创建成功`)
  } catch (error: any) {
    ElMessage.error(error.message || '创建标签失败')
  }
}

const removeTag = (tagId: string) => {
  selectedTagIds.value = selectedTagIds.value.filter((id) => id !== tagId)
}

const getRandomColor = () => {
  const colors = [
    '#409EFF',
    '#67C23A',
    '#E6A23C',
    '#F56C6C',
    '#909399',
    '#00d4aa',
    '#9c27b0',
    '#ff5722'
  ]
  return colors[Math.floor(Math.random() * colors.length)]
}

onMounted(() => {
  loadTags()
})

defineExpose({
  refresh: loadTags
})
</script>
