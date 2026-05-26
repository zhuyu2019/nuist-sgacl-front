<template>
  <div class="latex-editor-manage-page nuist-full-height">
    <LatexSearch
      v-model="searchForm"
      @search="handleSearch"
      @reset="resetSearchParams"
    ></LatexSearch>

    <ElCard class="nuist-table-card">
      <NuistTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElSpace wrap>
            <ElButton @click="showDialog('add')" v-ripple>创建 LaTeX 项目</ElButton>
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

      <LatexDialog
        v-model:visible="dialogVisible"
        :type="dialogType"
        @submit="handleDialogSubmit"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import { useTable } from '@/hooks/core/useTable'
import { fetchGetLatexProjectList, fetchDeleteLatexProject } from '@/api/latex-manage'
import LatexSearch from './modules/latex-search.vue'
import LatexDialog from './modules/latex-dialog.vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { DialogType } from '@/types'

defineOptions({ name: 'LatexEditorManage' })

type LatexProjectItem = Api.LatexManage.LatexProjectItem

const dialogType = ref<DialogType>('add')
const dialogVisible = ref(false)

const selectedRows = ref<LatexProjectItem[]>([])

const searchForm = ref<Api.LatexManage.LatexSearchParams>({
  name: undefined,
  page: 1,
  pageSize: 20
})

// Wrapper to provide correct paginated type inference for useTable
async function fetchProjects(params: Api.LatexManage.LatexSearchParams) {
  const res = await fetchGetLatexProjectList(params)
  return res as unknown as Api.Common.PaginatedResponse<LatexProjectItem>
}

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
    apiFn: fetchProjects,
    apiParams: {
      ...searchForm.value
    },
    paginationKey: { current: 'page', size: 'pageSize' },
    columnsFactory: () => [
      { type: 'selection', align: 'center' },
      { type: 'index', width: 60, label: '序号', align: 'center' },
      {
        prop: 'name',
        label: '项目名称',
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
        prop: 'templateName',
        label: '模板',
        width: 120,
        align: 'center'
      },
      {
        prop: 'fileCount',
        label: '文件数',
        width: 80,
        align: 'center'
      },
      {
        prop: 'snapshotCount',
        label: '快照数',
        width: 80,
        align: 'center'
      },
      {
        prop: 'createdAt',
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
        formatter: (row: LatexProjectItem) =>
          h('div', { class: 'flex items-center justify-center gap-1' }, [
            h(NuistButtonTable, {
              type: 'view',
              tooltip: '打开',
              onClick: () => openProject(row)
            }),
            h(NuistButtonTable, {
              type: 'delete',
              onClick: () => deleteProject(row)
            })
          ])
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

const handleSearch = (params: Api.LatexManage.LatexSearchParams) => {
  replaceSearchParams(params)
  getData()
}

const showDialog = (type: DialogType): void => {
  dialogType.value = type
  nextTick(() => {
    dialogVisible.value = true
  })
}

const openProject = (row: LatexProjectItem) => {
  window.api?.openLatexEditor({ projectId: row.id })
}

const deleteProject = async (row: LatexProjectItem) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除 LaTeX 项目 "${row.name}" 吗？删除后项目内所有文件将被删除。`,
      '删除项目',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'error'
      }
    )
    await fetchDeleteLatexProject(row.id)
    ElMessage.success('删除成功')
    getData()
  } catch (error: any) {
    if (error !== 'cancel') {
      console.error('删除项目失败:', error)
    }
  }
}

const handleDialogSubmit = async () => {
  dialogVisible.value = false
  getData()
}

const handleSelectionChange = (selection: LatexProjectItem[]): void => {
  selectedRows.value = selection
}
</script>
