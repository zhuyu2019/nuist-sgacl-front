<template>
  <div class="notebook-manage-page nuist-full-height">
    <NotebookSearch
      v-model="searchForm"
      @search="handleSearch"
      @reset="resetSearchParams"
    ></NotebookSearch>

    <ElCard class="nuist-table-card">
      <NuistTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElSpace wrap>
            <ElButton @click="showDialog('add')" v-ripple>新增笔记库</ElButton>
          </ElSpace>
        </template>
      </NuistTableHeader>

      <NuistTable
        :loading="loading"
        :data="data"
        :columns="columns"
        :pagination="pagination"
        @selection-change="handleSelectionChange"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      >
      </NuistTable>

      <NotebookDialog
        v-model:visible="dialogVisible"
        :type="dialogType"
        :notebook-data="currentNotebookData"
        @submit="handleDialogSubmit"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import { useTable } from '@/hooks/core/useTable'
import { fetchGetNotebookList, fetchDeleteNotebook } from '@/api/note-manage'
import NotebookSearch from './modules/notebook-search.vue'
import NotebookDialog from './modules/notebook-dialog.vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { DialogType } from '@/types'

defineOptions({ name: 'NotebookManage' })

type NotebookListItem = Api.NoteManage.NotebookListItem

const dialogType = ref<DialogType>('add')
const dialogVisible = ref(false)
const currentNotebookData = ref<Partial<NotebookListItem>>({})

const selectedRows = ref<NotebookListItem[]>([])

const searchForm = ref<Api.NoteManage.NotebookSearchParams>({
  name: undefined,
  current: 1,
  size: 20
})

const {
  columns,
  columnChecks,
  data,
  loading,
  pagination,
  getData,
  replaceSearchParams,
  resetSearchParams,
  handleSizeChange,
  handleCurrentChange,
  refreshData
} = useTable({
  core: {
    apiFn: fetchGetNotebookList,
    apiParams: {
      current: 1,
      size: 20,
      ...searchForm.value
    },
    columnsFactory: () => [
      { type: 'selection', align: 'center' },
      { type: 'index', width: 60, label: '序号', align: 'center' },
      {
        prop: 'name',
        label: '笔记库名称',
        minWidth: 180,
        align: 'center',
        showOverflowTooltip: true
      },
      {
        prop: 'description',
        label: '描述',
        minWidth: 200,
        align: 'center',
        showOverflowTooltip: true
      },
      {
        prop: 'noteCount',
        label: '笔记数量',
        width: 100,
        align: 'center'
      },
      {
        prop: 'createTime',
        label: '创建时间',
        width: 170,
        align: 'center'
      },
      {
        prop: 'operation',
        label: '操作',
        width: 200,
        align: 'center',
        fixed: 'right',
        formatter: (row: NotebookListItem) =>
          h(
            'div',
            { class: 'flex items-center justify-center gap-1' },
            [
              h(NuistButtonTable, {
                type: 'view',
                tooltip: '打开',
                onClick: () => openNotebook(row)
              }),
              h(NuistButtonTable, {
                type: 'edit',
                onClick: () => showDialog('edit', row)
              }),
              h(NuistButtonTable, {
                type: 'delete',
                onClick: () => deleteNotebook(row)
              })
            ]
          )
      }
    ]
  },
  transform: {
    dataTransformer: (records) => {
      if (!Array.isArray(records)) {
        console.warn('数据转换器: 期望数组类型，实际收到:', typeof records)
        return []
      }
      return records
    }
  }
})

const handleSearch = (params: Api.NoteManage.NotebookSearchParams) => {
  replaceSearchParams(params)
  getData()
}

const showDialog = (type: DialogType, row?: NotebookListItem): void => {
  dialogType.value = type
  currentNotebookData.value = row || {}
  nextTick(() => {
    dialogVisible.value = true
  })
}

const openNotebook = (row: NotebookListItem) => {
  window.api?.openNoteEditor(row.id)
}

const deleteNotebook = async (row: NotebookListItem) => {
  try {
    await ElMessageBox.confirm(`确定要删除笔记库 "${row.name}" 吗？删除后笔记库内所有笔记将被删除。`, '删除笔记库', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'error'
    })
    await fetchDeleteNotebook(row.id)
    ElMessage.success('删除成功')
    getData()
  } catch (error: any) {
    if (error !== 'cancel') {
      console.error('删除笔记库失败:', error)
    }
  }
}

const handleDialogSubmit = async () => {
  dialogVisible.value = false
  currentNotebookData.value = {}
  getData()
}

const handleSelectionChange = (selection: NotebookListItem[]): void => {
  selectedRows.value = selection
}
</script>
