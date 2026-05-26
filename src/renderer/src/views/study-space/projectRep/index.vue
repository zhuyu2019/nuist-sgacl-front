<template>
  <div class="project-rep-page nuist-full-height">
    <ProjectSearch v-model="searchForm" @search="handleSearch" @reset="resetSearchParams" />

    <ElCard class="nuist-table-card">
      <NuistTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElSpace wrap>
            <ElButton v-ripple @click="showDialog('add')">新增项目</ElButton>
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
      />

      <ProjectDialog
        v-model:visible="dialogVisible"
        :type="dialogType"
        :project-data="currentProjectData"
        @submit="handleDialogSubmit"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import { h, nextTick, ref } from 'vue'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import { useTable } from '@/hooks/core/useTable'
import { fetchGetProjectList, fetchDeleteProject } from '@/api/project-manage'
import { ElMessage, ElMessageBox } from 'element-plus'
import ProjectSearch from './modules/project-search.vue'
import ProjectDialog from './modules/project-dialog.vue'

defineOptions({ name: 'ProjectRep' })

type DialogType = 'add' | 'edit'

interface ProjectSearchParams {
  keyword?: string
  page?: number
  pageSize?: number
}

interface ProjectItem {
  id: string
  name: string
  description?: string
  directoryPath?: string
  createdAt?: string
  updatedAt?: string
}

const dialogType = ref<DialogType>('add')
const dialogVisible = ref(false)
const currentProjectData = ref<Partial<ProjectItem>>({})
const selectedRows = ref<ProjectItem[]>([])

interface ProjectListResponse {
  records: ProjectItem[]
  total: number
  current: number
  size: number
}

const searchForm = ref<ProjectSearchParams>({
  keyword: undefined,
  page: 1,
  pageSize: 20
})

async function fetchProjects(params: ProjectSearchParams): Promise<ProjectListResponse> {
  const res = await fetchGetProjectList(params)
  return {
    records: res.records || [],
    total: res.total || 0,
    current: params.page || 1,
    size: params.pageSize || 20
  }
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
        minWidth: 220,
        align: 'center',
        showOverflowTooltip: true,
        formatter: (row: ProjectItem) => row.description || '-'
      },
      {
        prop: 'directoryPath',
        label: '项目目录',
        minWidth: 360,
        align: 'center',
        showOverflowTooltip: true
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
        formatter: (row: ProjectItem) =>
          h('div', { class: 'flex items-center justify-center gap-1' }, [
            h(NuistButtonTable, {
              type: 'view',
              tooltip: '打开',
              onClick: () => openProject(row)
            }),
            h(NuistButtonTable, {
              type: 'edit',
              onClick: () => showDialog('edit', row)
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

function handleSearch(params: ProjectSearchParams): void {
  replaceSearchParams(params)
  getData()
}

function showDialog(type: DialogType, row?: ProjectItem): void {
  dialogType.value = type
  currentProjectData.value = row || {}
  nextTick(() => {
    dialogVisible.value = true
  })
}

function openProject(row: ProjectItem): void {
  if (!row.directoryPath) {
    ElMessage.warning('请先设置项目目录')
    return
  }
  const params = {
    projectId: row.id,
    projectName: row.name,
    directoryPath: row.directoryPath
  }

  if (typeof window.api?.openProjectChat === 'function') {
    window.api.openProjectChat(params)
    return
  }

  const query = new URLSearchParams(params).toString()
  window.open(`#/project-chat?${query}`, '_blank')
  ElMessage.warning('当前窗口预加载脚本未更新，重启 Electron 后将打开独立项目对话窗口')
}

async function deleteProject(row: ProjectItem): Promise<void> {
  try {
    await ElMessageBox.confirm(`确定要删除项目 "${row.name}" 吗？`, '删除项目', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'error'
    })
    await fetchDeleteProject(row.id)
    ElMessage.success('删除成功')
    getData()
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除项目失败:', error)
    }
  }
}

function handleDialogSubmit(): void {
  dialogVisible.value = false
  currentProjectData.value = {}
  getData()
}

function handleSelectionChange(selection: ProjectItem[]): void {
  selectedRows.value = selection
}
</script>
