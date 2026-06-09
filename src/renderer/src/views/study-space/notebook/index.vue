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
import {
  fetchGetNotebookList,
  fetchDeleteNotebook,
  fetchGetNotebookDetail,
  fetchGetNoteList,
  fetchGetNoteDetail
} from '@/api/note-manage'
import NotebookSearch from './modules/notebook-search.vue'
import NotebookDialog from './modules/notebook-dialog.vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { DialogType } from '@/types'
import { fetchUpdateNotebook } from '@/api/note-manage'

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

const TAG_COLORS = [
  '#409EFF',
  '#67C23A',
  '#E6A23C',
  '#F56C6C',
  '#909399',
  '#9c27b0',
  '#ff5722',
  '#00d4aa'
]
const MAX_TAGS = 5

const openTagEditor = (row: NotebookListItem) => {
  if ((row.tags || []).length >= MAX_TAGS) {
    ElMessage.warning(`最多只能添加 ${MAX_TAGS} 个标签`)
    return
  }
  ElMessageBox.prompt('请输入标签名称', '添加标签', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputPattern: /\S/,
    inputErrorMessage: '标签名称不能为空'
  })
    .then(async ({ value }) => {
      const name = value.trim()
      const tags = [...(row.tags || [])]
      if (tags.some((t) => t.name === name)) {
        ElMessage.warning('标签已存在')
        return
      }
      if (tags.length >= MAX_TAGS) {
        ElMessage.warning(`最多只能添加 ${MAX_TAGS} 个标签`)
        return
      }
      const color = TAG_COLORS[tags.length % TAG_COLORS.length]
      tags.push({ name, color })
      await fetchUpdateNotebook(row.id, { tags })
      row.tags = tags
    })
    .catch(() => {})
}

const removeTag = async (row: NotebookListItem, tagName: string) => {
  try {
    await ElMessageBox.confirm(`确定要删除标签"${tagName}"吗？`, '删除标签', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    const newTags = (row.tags || []).filter((t) => t.name !== tagName)
    await fetchUpdateNotebook(row.id, { tags: newTags })
    row.tags = newTags
  } catch (error) {
    if (error !== 'cancel') {
      console.error('移除标签失败:', error)
    }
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
        prop: 'tags',
        label: '标签',
        minWidth: 180,
        align: 'center',
        formatter: (row: NotebookListItem) =>
          h('div', { class: 'flex flex-wrap gap-1 justify-center' }, [
            ...(row.tags || []).map((tag) =>
              h(
                'span',
                {
                  style: {
                    backgroundColor: tag.color + '20',
                    borderColor: tag.color,
                    color: tag.color
                  },
                  class: 'py-0.5 px-1.5 text-xs border rounded cursor-pointer hover:opacity-80',
                  onClick: (e: MouseEvent) => {
                    e.stopPropagation()
                    removeTag(row, tag.name)
                  },
                  title: '点击删除标签'
                },
                tag.name
              )
            ),
            h(
              'span',
              {
                style: { borderStyle: 'dashed' },
                class:
                  'py-0.5 px-1.5 text-xs border border-g-400 rounded cursor-pointer text-g-500 hover:border-primary hover:text-primary',
                onClick: () => openTagEditor(row)
              },
              '+ 添加'
            )
          ])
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
          h('div', { class: 'flex items-center justify-center gap-1' }, [
            h(NuistButtonTable, {
              type: 'view',
              tooltip: '打开',
              onClick: () => openNotebook(row)
            }),
            h(NuistButtonTable, {
              icon: 'ri:share-forward-line',
              buttonBgColor: 'rgba(64, 158, 255, 0.12)',
              iconColor: '#409EFF',
              tooltip: '分享',
              onClick: () => shareNotebook(row)
            }),
            h(NuistButtonTable, {
              type: 'edit',
              onClick: () => showDialog('edit', row)
            }),
            h(NuistButtonTable, {
              type: 'delete',
              onClick: () => deleteNotebook(row)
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

const shareNotebook = async (row: NotebookListItem) => {
  try {
    const notebook = await fetchGetNotebookDetail(row.id)
    const list = await fetchGetNoteList(row.id, { current: 1, size: 1000 })
    const notes = await Promise.all((list.records || []).map((note) => fetchGetNoteDetail(note.id)))
    window.api?.openChat({
      share: {
        type: 'share',
        source: 'notebook',
        sourceId: notebook.id,
        title: notebook.name || '未命名笔记库',
        summary: `${notes.length} 篇笔记${notebook.description ? ` · ${notebook.description}` : ''}`,
        payload: {
          name: notebook.name,
          description: notebook.description,
          coverImage: notebook.coverImage,
          sortOrder: notebook.sortOrder,
          tags: notebook.tags,
          notes: notes.map((note) => ({
            title: note.title,
            content: note.content || ''
          }))
        }
      } satisfies Api.Chat.RichMessageBlock
    })
  } catch {
    ElMessage.error('分享笔记库失败')
  }
}

const deleteNotebook = async (row: NotebookListItem) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除笔记库 "${row.name}" 吗？删除后笔记库内所有笔记将被删除。`,
      '删除笔记库',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'error'
      }
    )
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
