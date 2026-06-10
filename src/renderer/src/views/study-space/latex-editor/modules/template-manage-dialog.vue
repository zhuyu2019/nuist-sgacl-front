<template>
  <ElDialog
    v-model="dialogVisible"
    title="模板管理"
    width="720px"
    align-center
    :close-on-click-modal="false"
    @open="loadTemplates"
  >
    <div class="template-manage-toolbar">
      <span class="template-manage-tip">当前模板用于创建文稿时初始化文件结构</span>
      <ElButton :loading="loading" @click="loadTemplates" v-ripple>刷新</ElButton>
    </div>

    <ElTable v-loading="loading" :data="templates" border>
      <ElTableColumn prop="title" label="模板名称" min-width="130" show-overflow-tooltip />
      <ElTableColumn prop="name" label="模板标识" width="150" show-overflow-tooltip />
      <ElTableColumn prop="fileCount" label="文件数" width="90" align="center">
        <template #default="{ row }">
          <ElTag size="small" effect="plain">{{ row.fileCount ?? '-' }}</ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="description" label="说明" min-width="260" show-overflow-tooltip />
    </ElTable>

    <template #footer>
      <ElButton @click="dialogVisible = false">关闭</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchGetLatexTemplateList } from '@/api/latex-manage'

interface Props {
  visible: boolean
}

interface Emits {
  (e: 'update:visible', value: boolean): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const loading = ref(false)
const templates = ref<Api.LatexManage.LatexTemplateItem[]>([])

const loadTemplates = async () => {
  loading.value = true
  try {
    templates.value = await fetchGetLatexTemplateList()
  } catch (error) {
    console.error('获取模板列表失败:', error)
    templates.value = []
  } finally {
    loading.value = false
  }
}
</script>

<style lang="scss" scoped>
.template-manage-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.template-manage-tip {
  font-size: 13px;
  color: var(--nuist-gray-500);
}
</style>
