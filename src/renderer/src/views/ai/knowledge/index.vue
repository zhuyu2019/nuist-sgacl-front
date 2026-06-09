<template>
  <div class="knowledge-page nuist-full-height">
    <ElRow :gutter="12" class="flex-1 min-h-0">
      <ElCol :span="8" class="h-full">
        <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
          <NuistTableHeader
            :loading="kbLoading"
            layout="refresh,size"
            @refresh="loadKnowledgeBases"
          >
            <template #left>
              <ElButton v-ripple @click="showKbDialog('add')">{{
                t('knowledge.createKb')
              }}</ElButton>
            </template>
          </NuistTableHeader>

          <NuistTable
            row-key="id"
            :loading="kbLoading"
            :columns="kbColumns"
            :data="kbList"
            :stripe="false"
            :pagination="kbPagination"
            highlight-current-row
            @current-change="handleKbSelect"
            @pagination:size-change="handleKbSizeChange"
            @pagination:current-change="handleKbCurrentChange"
          >
            <template #empty>
              <ElEmpty :description="t('knowledge.noKb')" />
            </template>
          </NuistTable>
        </ElCard>
      </ElCol>

      <ElCol :span="16" class="h-full">
        <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
          <NuistTableHeader :loading="docLoading" layout="refresh,size" @refresh="loadDocuments">
            <template #left>
              <ElButton
                type="primary"
                :disabled="!currentKbId"
                v-ripple
                @click="showAddDocDialog"
                >{{ t('knowledge.addDoc') }}</ElButton
              >
            </template>
          </NuistTableHeader>

          <ElEmpty v-if="!currentKbId" :description="t('knowledge.selectKb')" />
          <NuistTable
            v-else
            row-key="id"
            :loading="docLoading"
            :columns="docColumns"
            :data="docList"
            :stripe="false"
            :pagination="docPagination"
            @pagination:size-change="handleDocSizeChange"
            @pagination:current-change="handleDocCurrentChange"
          >
            <template #empty>
              <ElEmpty :description="t('knowledge.noDoc')" />
            </template>
          </NuistTable>
        </ElCard>
      </ElCol>
    </ElRow>

    <KbDialog
      v-model:visible="kbDialogVisible"
      :type="kbDialogType"
      :row-data="currentKbRow"
      @success="handleKbSuccess"
    />

    <AddDocDialog
      v-model:visible="addDocDialogVisible"
      :knowledge-id="currentKbId"
      @success="handleAddDocSuccess"
    />

    <NuistProgressDialog
      v-model="taskProgressVisible"
      title="正在处理文档..."
      :progress="taskProgress"
      :message="taskProgressMessage"
      :error="taskProgressError"
    />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useTableColumns } from '@/hooks/core/useTableColumns'
import {
  fetchKnowledgeList,
  fetchDeleteKnowledge,
  fetchDocumentList,
  fetchDeleteDocument,
  fetchRebuildDocument
} from '@/api/knowledge'
import { fetchGetDictDataByType } from '@/api/system-manage'
import { ElTag, ElMessageBox, ElMessage } from 'element-plus'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import NuistProgressDialog from '@/components/core/progress/nuist-progress-dialog/index.vue'
import { fetchTaskStatus } from '@/api/knowledge'
import { useTaskStore } from '@/store/modules/task'
import KbDialog from './modules/kb-dialog.vue'
import AddDocDialog from './modules/add-doc-dialog.vue'

defineOptions({ name: 'AiKnowledge' })

const { t } = useI18n()

type KnowledgeItem = Api.Knowledge.KnowledgeItem
type DocumentItem = Api.Knowledge.DocumentItem

const kbLoading = ref(false)
const kbList = ref<KnowledgeItem[]>([])
const currentKbId = ref<string>('')

const docLoading = ref(false)
const docList = ref<DocumentItem[]>([])

const kbPagination = reactive({ current: 1, size: 10, total: 0 })
const docPagination = reactive({ current: 1, size: 10, total: 0 })

const loadKnowledgeBases = async () => {
  kbLoading.value = true
  try {
    const res = await fetchKnowledgeList({
      page: kbPagination.current,
      pageSize: kbPagination.size
    })
    kbList.value = res.records || []
    kbPagination.total = res.total || 0
  } catch (error) {
    console.error('获取知识库列表失败:', error)
  } finally {
    kbLoading.value = false
  }
}

const loadDocuments = async () => {
  if (!currentKbId.value) return
  docLoading.value = true
  try {
    const res = await fetchDocumentList(currentKbId.value, {
      page: docPagination.current,
      pageSize: docPagination.size
    })
    docList.value = res.records || []
    docPagination.total = res.total || 0
  } catch (error) {
    console.error('获取文档列表失败:', error)
  } finally {
    docLoading.value = false
  }
}

const handleKbSelect = (row: KnowledgeItem) => {
  if (row) {
    currentKbId.value = row.id
    loadDocuments()
  }
}

const getStatusMap = () => ({
  0: { label: t('knowledge.status.empty'), type: 'info' as const },
  1: { label: t('knowledge.status.building'), type: 'warning' as const },
  2: { label: t('knowledge.status.ready'), type: 'success' as const },
  3: { label: t('knowledge.status.failed'), type: 'danger' as const }
})

const getSourceTypeMap = () => ({
  paper: t('knowledge.source.paper'),
  note: t('knowledge.source.note'),
  upload: t('knowledge.source.upload')
})

const categoryMap = ref<Record<string, { label: string; value: string }>>({})

const loadCategoryDict = async () => {
  try {
    const data = await fetchGetDictDataByType('knowledge_category')
    data.forEach((item) => {
      categoryMap.value[item.dictValue.trim()] = {
        label: item.dictLabel,
        value: item.dictValue
      }
    })
  } catch (error) {
    console.error('加载分类字典失败:', error)
  }
}

const { columns: kbColumns } = useTableColumns(() => [
  {
    prop: 'name',
    label: t('knowledge.table.name'),
    minWidth: 120,
    align: 'center'
  },
  {
    prop: 'category',
    label: t('knowledge.table.category'),
    width: 100,
    align: 'center',
    formatter: (row: KnowledgeItem) => {
      if (!row.category) return '-'
      const cat = categoryMap.value[row.category]
      if (cat) {
        return h(ElTag, { type: 'primary' }, () => cat.label)
      }
      return row.category
    }
  },
  {
    prop: 'status',
    label: t('knowledge.table.status'),
    width: 90,
    align: 'center',
    formatter: (row: KnowledgeItem) => {
      const statusMap = getStatusMap()
      const s = statusMap[row.status] || statusMap[0]
      return h(ElTag, { type: s.type }, () => s.label)
    }
  },
  {
    prop: 'chunkCount',
    label: t('knowledge.table.chunkCount'),
    width: 80,
    align: 'center'
  },
  {
    prop: 'operation',
    label: t('knowledge.table.operation'),
    width: 130,
    align: 'center',
    fixed: 'right',
    formatter: (row: KnowledgeItem) => {
      return h('div', { class: 'flex justify-center gap-1' }, [
        h(NuistButtonTable, {
          icon: 'ri:edit-line',
          iconClass: 'bg-primary/12 text-primary',
          onClick: () => showKbDialog('edit', row)
        }),
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDeleteKb(row)
        })
      ])
    }
  }
])

const { columns: docColumns } = useTableColumns(() => [
  {
    prop: 'title',
    label: t('knowledge.table.docName'),
    minWidth: 180,
    align: 'center'
  },
  {
    prop: 'sourceType',
    label: t('knowledge.table.source'),
    width: 80,
    align: 'center',
    formatter: (row: DocumentItem) => {
      const sourceTypeMap = getSourceTypeMap()
      return sourceTypeMap[row.sourceType] || row.sourceType
    }
  },
  {
    prop: 'chunkCount',
    label: t('knowledge.table.chunkCount'),
    width: 80,
    align: 'center'
  },
  {
    prop: 'status',
    label: t('knowledge.table.status'),
    width: 90,
    align: 'center',
    formatter: (row: DocumentItem) => {
      const statusMap = getStatusMap()
      const s = statusMap[row.status] || statusMap[0]
      return h(ElTag, { type: s.type }, () => s.label)
    }
  },
  {
    prop: 'createdAt',
    label: t('knowledge.table.createdAt'),
    minWidth: 150,
    align: 'center'
  },
  {
    prop: 'operation',
    label: t('knowledge.table.operation'),
    width: 130,
    align: 'center',
    fixed: 'right',
    formatter: (row: DocumentItem) => {
      const btns: any[] = []
      if (row.status !== 2) {
        btns.push(
          h(NuistButtonTable, {
            icon: 'ri:refresh-line',
            iconClass: 'bg-warning/12 text-warning',
            onClick: () => handleRebuildDoc(row)
          })
        )
      }
      btns.push(
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDeleteDoc(row)
        })
      )
      return h('div', { class: 'flex justify-center gap-1' }, btns)
    }
  }
])

const kbDialogVisible = ref(false)
const kbDialogType = ref<'add' | 'edit'>('add')
const currentKbRow = ref<KnowledgeItem>()

const handleKbSizeChange = (size: number) => {
  kbPagination.size = size
  kbPagination.current = 1
  loadKnowledgeBases()
}
const handleKbCurrentChange = (cur: number) => {
  kbPagination.current = cur
  loadKnowledgeBases()
}
const handleDocSizeChange = (size: number) => {
  docPagination.size = size
  docPagination.current = 1
  loadDocuments()
}
const handleDocCurrentChange = (cur: number) => {
  docPagination.current = cur
  loadDocuments()
}

const showKbDialog = (type: 'add' | 'edit', row?: KnowledgeItem) => {
  kbDialogType.value = type
  currentKbRow.value = row
  kbDialogVisible.value = true
}

const handleKbSuccess = () => {
  loadKnowledgeBases()
}

const handleDeleteKb = async (row: KnowledgeItem) => {
  try {
    await ElMessageBox.confirm(
      t('knowledge.confirm.deleteKb', { name: row.name }),
      t('common.tips'),
      { type: 'warning' }
    )
    await fetchDeleteKnowledge(row.id)
    ElMessage.success(t('knowledge.message.deleteSuccess'))
    if (currentKbId.value === row.id) {
      currentKbId.value = ''
      docList.value = []
    }
    loadKnowledgeBases()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}

const addDocDialogVisible = ref(false)

const showAddDocDialog = () => {
  if (!currentKbId.value) return
  addDocDialogVisible.value = true
}

const taskProgressVisible = ref(false)
const taskProgress = ref(0)
const taskProgressMessage = ref('')
const taskProgressError = ref(false)
let taskPollTimer: ReturnType<typeof setInterval> | null = null
const taskStore = useTaskStore()

const stopTaskProgress = () => {
  if (taskPollTimer) {
    clearInterval(taskPollTimer)
    taskPollTimer = null
  }
}

const startTaskProgress = (taskId: string) => {
  stopTaskProgress()
  taskProgress.value = 0
  taskProgressMessage.value = '开始处理文档...'
  taskProgressError.value = false
  taskProgressVisible.value = true

  taskStore.subscribe(taskId)

  taskPollTimer = setInterval(async () => {
    try {
      const res = await fetchTaskStatus(taskId)
      if (res.state === 'SUCCESS') {
        taskProgress.value = 100
        taskProgressMessage.value = '处理完成'
        stopTaskProgress()
        loadDocuments()
        loadKnowledgeBases()
      } else if (res.state === 'FAILURE') {
        taskProgressError.value = true
        taskProgressMessage.value = (res as any).error || res.message || '处理失败'
        stopTaskProgress()
      } else if (res.state === 'PROCESSING') {
        taskProgress.value = res.progress
        taskProgressMessage.value = res.message
      }
    } catch {
      // 忽略轮询错误
    }
  }, 1000)
}

const handleAddDocSuccess = (payload?: { taskIds?: string[] }) => {
  loadDocuments()
  loadKnowledgeBases()
  if (payload?.taskIds && payload.taskIds.length > 0) {
    startTaskProgress(payload.taskIds[payload.taskIds.length - 1])
  }
}

const handleDeleteDoc = async (row: DocumentItem) => {
  try {
    await ElMessageBox.confirm(
      t('knowledge.confirm.deleteDoc', { name: row.title }),
      t('common.tips'),
      { type: 'warning' }
    )
    await fetchDeleteDocument(currentKbId.value, row.id)
    ElMessage.success(t('knowledge.message.deleteSuccess'))
    loadDocuments()
    loadKnowledgeBases()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}

const handleRebuildDoc = async (row: DocumentItem) => {
  try {
    await fetchRebuildDocument(currentKbId.value, row.id)
    ElMessage.info(t('knowledge.confirm.rebuildStarted'))
    loadDocuments()
    loadKnowledgeBases()
  } catch (error) {
    console.error('重建失败:', error)
  }
}

onMounted(async () => {
  await loadCategoryDict()
  loadKnowledgeBases()
})
</script>

<style scoped lang="scss">
.knowledge-page {
  display: flex;
  flex-direction: column;

  :deep(.el-row) {
    flex: 1;
    min-height: 0;
  }

  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
}
</style>
