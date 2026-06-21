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
      <span class="template-manage-tip">管理文稿模板，支持编辑文件结构和删除</span>
      <div class="template-manage-actions">
        <ElButton type="primary" @click="showCreateDialog = true" v-ripple>新增模板</ElButton>
        <ElButton :loading="loading" @click="loadTemplates" v-ripple>刷新</ElButton>
      </div>
    </div>

    <ElTable v-loading="loading" :data="templates" border>
      <ElTableColumn prop="name" label="模板名称" min-width="160" show-overflow-tooltip />
      <ElTableColumn prop="fileCount" label="文件数" width="90" align="center">
        <template #default="{ row }">
          <ElTag size="small" effect="plain">{{ row.fileCount ?? '-' }}</ElTag>
        </template>
      </ElTableColumn>
      <ElTableColumn prop="description" label="说明" min-width="220" show-overflow-tooltip />
      <ElTableColumn label="操作" width="140" align="center">
        <template #default="{ row }">
          <ElButton type="primary" link size="small" @click="handleEdit(row)">编辑</ElButton>
          <ElButton type="danger" link size="small" @click="handleDelete(row)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>

    <template #footer>
      <ElButton @click="dialogVisible = false">关闭</ElButton>
    </template>
  </ElDialog>

  <!-- 新增模板弹框 -->
  <TemplateCreateDialog
    v-model:visible="showCreateDialog"
    @created="handleTemplateCreated"
  />
</template>

<script setup lang="ts">
import { fetchGetLatexTemplateList, fetchDeleteLatexTemplate } from '@/api/latex-manage'
import TemplateCreateDialog from './template-create-dialog.vue'

interface Props {
  visible: boolean
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'edit', templateId: string): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const loading = ref(false)
const templates = ref<Api.LatexManage.LatexTemplateItem[]>([])
const showCreateDialog = ref(false)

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

const handleEdit = (row: Api.LatexManage.LatexTemplateItem) => {
  dialogVisible.value = false
  emit('edit', row.id)
}

const handleDelete = async (row: Api.LatexManage.LatexTemplateItem) => {
  try {
    await ElMessageBox.confirm(
      `确定删除模板「${row.name}」吗？删除后不可恢复。`,
      '删除确认',
      { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }

  try {
    await fetchDeleteLatexTemplate(row.id)
    ElMessage.success('删除成功')
    await loadTemplates()
  } catch (error) {
    console.error('删除模板失败:', error)
  }
}

const handleTemplateCreated = (templateId: string) => {
  dialogVisible.value = false
  emit('edit', templateId)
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

.template-manage-actions {
  display: flex;
  gap: 8px;
}
</style>
