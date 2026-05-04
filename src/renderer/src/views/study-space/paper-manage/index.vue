<!-- 论文管理页面 -->
<template>
  <div class="paper-manage-page nuist-full-height">
    <!-- 搜索栏 -->
    <PaperSearch
      v-model="searchForm"
      @search="handleSearch"
      @reset="resetSearchParams"
    ></PaperSearch>

    <ElCard class="nuist-table-card">
      <!-- 表格头部 -->
      <NuistTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElSpace wrap>
            <ElButton @click="showDialog('add')" v-ripple>新增论文</ElButton>
          </ElSpace>
        </template>
      </NuistTableHeader>

      <!-- 表格 -->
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

      <!-- 论文弹窗 -->
      <PaperDialog
        v-model:visible="dialogVisible"
        :type="dialogType"
        :paper-data="currentPaperData"
        @submit="handleDialogSubmit"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import { useTable } from '@/hooks/core/useTable'
import { fetchGetPaperList, fetchDeletePaper } from '@/api/paper-manage'
import PaperSearch from './modules/paper-search.vue'
import PaperDialog from './modules/paper-dialog.vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { DialogType } from '@/types'
import { fetchUpdatePaper } from '@/api/paper-manage'

defineOptions({ name: 'PaperManage' })

type PaperListItem = Api.PaperManage.PaperListItem

// 弹窗相关
const dialogType = ref<DialogType>('add')
const dialogVisible = ref(false)
const currentPaperData = ref<Partial<PaperListItem>>({})

// 选中行
const selectedRows = ref<PaperListItem[]>([])

// 搜索表单
const searchForm = ref({
  title: undefined,
  authors: undefined,
  journal: undefined
})

// 行内标签编辑
const TAG_COLORS = ['#409EFF','#67C23A','#E6A23C','#F56C6C','#909399','#9c27b0','#ff5722','#00d4aa']
const MAX_TAGS = 5

const openTagEditor = (row: PaperListItem) => {
  if ((row.tags || []).length >= MAX_TAGS) {
    ElMessage.warning(`最多只能添加 ${MAX_TAGS} 个标签`)
    return
  }
  ElMessageBox.prompt('请输入标签名称', '添加标签', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputPattern: /\S/,
    inputErrorMessage: '标签名称不能为空'
  }).then(async ({ value }) => {
    const name = value.trim()
    const tags = [...(row.tags || [])]
    if (tags.some(t => t.name === name)) {
      ElMessage.warning('标签已存在')
      return
    }
    if (tags.length >= MAX_TAGS) {
      ElMessage.warning(`最多只能添加 ${MAX_TAGS} 个标签`)
      return
    }
    const color = TAG_COLORS[tags.length % TAG_COLORS.length]
    tags.push({ name, color })
    await fetchUpdatePaper(row.id, { tags })
    row.tags = tags
  }).catch(() => {})
}

const removeTag = async (row: PaperListItem, tagName: string) => {
  try {
    await ElMessageBox.confirm(`确定要删除标签"${tagName}"吗？`, '删除标签', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    const newTags = (row.tags || []).filter(t => t.name !== tagName)
    await fetchUpdatePaper(row.id, { tags: newTags })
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
  // 核心配置
  core: {
    apiFn: fetchGetPaperList,
    apiParams: {
      current: 1,
      size: 20,
      ...searchForm.value
    },
    columnsFactory: () => [
      { type: 'selection', align: 'center' },
      { type: 'index', width: 60, label: '序号', align: 'center' },
      {
        prop: 'title',
        label: '论文标题',
        minWidth: 200,
        align: 'center',
        showOverflowTooltip: true
      },
      {
        prop: 'authors',
        label: '作者',
        minWidth: 150,
        align: 'center',
        showOverflowTooltip: true
      },
      {
        prop: 'journal',
        label: '期刊',
        minWidth: 150,
        align: 'center',
        showOverflowTooltip: true
      },
      {
        prop: 'doi',
        label: 'DOI',
        minWidth: 150,
        align: 'center',
        showOverflowTooltip: true
      },
      {
        prop: 'publishYear',
        label: '发表年份',
        width: 100,
        align: 'center'
      },
      {
        prop: 'tags',
        label: '标签',
        minWidth: 180,
        align: 'center',
        formatter: (row: PaperListItem) =>
          h('div', { class: 'flex flex-wrap gap-1 justify-center' }, [
            ...(row.tags || []).map((tag) =>
              h('span', {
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
              }, tag.name)
            ),
            h('span', {
              style: {
                borderStyle: 'dashed'
              },
              class: 'py-0.5 px-1.5 text-xs border border-g-400 rounded cursor-pointer text-g-500 hover:border-primary hover:text-primary',
              onClick: () => openTagEditor(row)
            }, '+ 添加')
          ])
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
        width: 280,
        align: 'center',
        fixed: 'right',
        formatter: (row) =>
          h(
            'div',
            [
              row.pdfUrl &&
                h(NuistButtonTable, {
                  type: 'view',
                  tooltip: '打开',
                  onClick: () =>
                    window.api?.openPdfReader(row.pdfUrl || '', row.title || row.pdfName, String(row.id))
                }),
              row.pdfUrl &&
                h(NuistButtonTable, {
                  icon: 'ri:download-line',
                  buttonBgColor: 'rgba(16, 185, 129, 0.12)',
                  iconColor: '#10b981',
                  onClick: () => {
                    const a = document.createElement('a')
                    a.href = row.pdfUrl || ''
                    a.download = row.pdfName || 'paper.pdf'
                    a.click()
                  }
                }),
              h(NuistButtonTable, {
                type: 'edit',
                onClick: () => showDialog('edit', row)
              }),
              h(NuistButtonTable, {
                type: 'delete',
                onClick: () => deletePaper(row)
              })
            ].filter(Boolean)
          )
      }
    ]
  },
  // 数据处理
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

/**
 * 搜索处理
 */
const handleSearch = (params: Api.PaperManage.PaperSearchParams) => {
  replaceSearchParams(params)
  getData()
}

/**
 * 显示论文弹窗
 */
const showDialog = (type: DialogType, row?: PaperListItem): void => {
  dialogType.value = type
  currentPaperData.value = row || {}
  nextTick(() => {
    dialogVisible.value = true
  })
}

/**
 * 删除论文
 */
const deletePaper = async (row: PaperListItem) => {
  try {
    await ElMessageBox.confirm(`确定要删除论文 "${row.title}" 吗？`, '删除论文', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'error'
    })
    await fetchDeletePaper(row.id)
    ElMessage.success('删除成功')
    getData()
  } catch (error: any) {
    if (error !== 'cancel') {
      console.error('删除论文失败:', error)
    }
  }
}

/**
 * 处理弹窗提交事件
 */
const handleDialogSubmit = async () => {
  dialogVisible.value = false
  currentPaperData.value = {}
  getData()
}

/**
 * 处理表格行选择变化
 */
const handleSelectionChange = (selection: PaperListItem[]): void => {
  selectedRows.value = selection
  console.log('选中行数据:', selectedRows.value)
}
</script>
