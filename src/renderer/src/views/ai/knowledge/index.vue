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
              <ElButton v-ripple @click="showKbDialog('add')">新建知识库</ElButton>
            </template>
          </NuistTableHeader>

          <NuistTable
            row-key="id"
            :loading="kbLoading"
            :columns="kbColumns"
            :data="kbList"
            :stripe="false"
            highlight-current-row
            @current-change="handleKbSelect"
          >
            <template #empty>
              <ElEmpty description="暂无知识库, 点击「新建」创建" />
            </template>
          </NuistTable>
        </ElCard>
      </ElCol>

      <ElCol :span="16" class="h-full">
        <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
          <NuistTableHeader
            :loading="docLoading"
            layout="refresh,size"
            @refresh="loadDocuments"
          >
            <template #left>
              <ElButton
                type="primary"
                :disabled="!currentKbId"
                v-ripple
                @click="showAddDocDialog"
              >添加文档</ElButton>
            </template>
          </NuistTableHeader>

          <ElEmpty v-if="!currentKbId" description="请先选择左侧知识库" />
          <NuistTable
            v-else
            row-key="id"
            :loading="docLoading"
            :columns="docColumns"
            :data="docList"
            :stripe="false"
          >
            <template #empty>
              <ElEmpty description="知识库为空, 点击「添加文档」导入" />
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
  </div>
</template>

<script setup lang="ts">
import { useTableColumns } from '@/hooks/core/useTableColumns'
import {
  fetchKnowledgeList,
  fetchDeleteKnowledge,
  fetchDocumentList,
  fetchDeleteDocument,
  fetchRebuildDocument,
} from '@/api/knowledge'
import { ElTag, ElMessageBox, ElMessage } from 'element-plus'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import KbDialog from './modules/kb-dialog.vue'
import AddDocDialog from './modules/add-doc-dialog.vue'

defineOptions({ name: 'AiKnowledge' })

type KnowledgeItem = Api.Knowledge.KnowledgeItem
type DocumentItem = Api.Knowledge.DocumentItem

const kbLoading = ref(false)
const kbList = ref<KnowledgeItem[]>([])
const currentKbId = ref<number>(0)

const docLoading = ref(false)
const docList = ref<DocumentItem[]>([])

const loadKnowledgeBases = async () => {
  kbLoading.value = true
  try {
    const res = await fetchKnowledgeList()
    kbList.value = res.records || []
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
    const res = await fetchDocumentList(currentKbId.value)
    docList.value = res.records || []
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

const statusMap: Record<number, { label: string; type: 'info' | 'warning' | 'success' | 'danger' }> = {
  0: { label: '空', type: 'info' },
  1: { label: '构建中', type: 'warning' },
  2: { label: '就绪', type: 'success' },
  3: { label: '失败', type: 'danger' },
}

const sourceTypeMap: Record<string, string> = {
  paper: '论文',
  note: '笔记',
  upload: '上传',
}

const { columns: kbColumns } = useTableColumns(() => [
  {
    prop: 'name',
    label: '知识库名称',
    minWidth: 120,
    align: 'center',
  },
  {
    prop: 'status',
    label: '状态',
    width: 90,
    align: 'center',
    formatter: (row: KnowledgeItem) => {
      const s = statusMap[row.status] || statusMap[0]
      return h(ElTag, { type: s.type }, () => s.label)
    },
  },
  {
    prop: 'chunkCount',
    label: '分块数',
    width: 80,
    align: 'center',
  },
  {
    prop: 'operation',
    label: '操作',
    width: 100,
    align: 'center',
    fixed: 'right',
    formatter: (row: KnowledgeItem) => {
      return h('div', { class: 'flex justify-center gap-1' }, [
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDeleteKb(row),
        }),
      ])
    },
  },
])

const { columns: docColumns } = useTableColumns(() => [
  {
    prop: 'title',
    label: '文档名称',
    minWidth: 180,
    align: 'center',
  },
  {
    prop: 'sourceType',
    label: '来源',
    width: 80,
    align: 'center',
    formatter: (row: DocumentItem) => sourceTypeMap[row.sourceType] || row.sourceType,
  },
  {
    prop: 'chunkCount',
    label: '分块数',
    width: 80,
    align: 'center',
  },
  {
    prop: 'status',
    label: '状态',
    width: 90,
    align: 'center',
    formatter: (row: DocumentItem) => {
      const s = statusMap[row.status] || statusMap[0]
      return h(ElTag, { type: s.type }, () => s.label)
    },
  },
  {
    prop: 'createdAt',
    label: '添加时间',
    minWidth: 150,
    align: 'center',
  },
  {
    prop: 'operation',
    label: '操作',
    width: 130,
    align: 'center',
    fixed: 'right',
    formatter: (row: DocumentItem) => {
      const btns: any[] = []
      if (row.status !== 2) {
        btns.push(
          h(ElButton, {
            size: 'small',
            type: 'warning',
            onClick: () => handleRebuildDoc(row),
          }, () => '重建')
        )
      }
      btns.push(
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDeleteDoc(row),
        })
      )
      return h('div', { class: 'flex justify-center gap-1' }, btns)
    },
  },
])

const kbDialogVisible = ref(false)
const kbDialogType = ref<'add' | 'edit'>('add')
const currentKbRow = ref<KnowledgeItem>()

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
    await ElMessageBox.confirm(`确定删除知识库 "${row.name}" 吗？所有文档和向量索引将一并删除。`, '提示', { type: 'warning' })
    await fetchDeleteKnowledge(row.id)
    ElMessage.success('删除成功')
    if (currentKbId.value === row.id) {
      currentKbId.value = 0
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

const handleAddDocSuccess = () => {
  loadDocuments()
}

const handleDeleteDoc = async (row: DocumentItem) => {
  try {
    await ElMessageBox.confirm(`确定删除文档 "${row.title}" 吗？`, '提示', { type: 'warning' })
    await fetchDeleteDocument(currentKbId.value, row.id)
    ElMessage.success('删除成功')
    loadDocuments()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}

const handleRebuildDoc = async (row: DocumentItem) => {
  try {
    await fetchRebuildDocument(currentKbId.value, row.id)
    ElMessage.info('已开始重建')
    loadDocuments()
  } catch (error) {
    console.error('重建失败:', error)
  }
}

onMounted(() => {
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
