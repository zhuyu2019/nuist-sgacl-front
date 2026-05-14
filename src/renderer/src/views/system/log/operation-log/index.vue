<!-- 操作日志页面 -->
<template>
  <div class="operation-log-page nuist-full-height">
    <!-- 搜索栏 -->
    <OperationLogSearch v-model="searchForm" @search="handleSearch" @reset="resetSearchParams" />

    <ElCard class="nuist-table-card">
      <!-- 表格头部 -->
      <NuistTableHeader
        v-model:columns="columnChecks"
        :loading="loading"
        @refresh="refreshData"
      />

      <!-- 表格 -->
      <NuistTable
        :loading="loading"
        :data="data"
        :columns="columns"
        :pagination="pagination"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      />

      <!-- 操作日志抽屉 -->
      <OperationLogDrawer
        v-model:visible="drawerVisible"
        :log-data="currentLogData"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import { useTable } from '@/hooks/core/useTable'
import { fetchOperationLogList } from '@/api/log'
import OperationLogSearch from './modules/operation-log-search.vue'
import OperationLogDrawer from './modules/operation-log-drawer.vue'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import { ElTag } from 'element-plus'

defineOptions({ name: 'OperationLog' })

type OperationLogItem = Api.Log.OperationLogItem

// 搜索表单（使用 Partial 因为 current/size 由 useTable 管理）
type OperationLogSearchForm = Partial<Api.Log.OperationLogSearchParams> & {
  datetimerange?: string[]
}

const searchForm = ref<OperationLogSearchForm>({
  username: undefined,
  method: undefined,
  resource: undefined,
  result: undefined,
  datetimerange: undefined
})

// 抽屉
const drawerVisible = ref(false)
const currentLogData = ref<OperationLogItem | null>(null)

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
    apiFn: fetchOperationLogList,
    apiParams: {
      current: 1,
      size: 20
    },
    excludeParams: ['datetimerange'],
    columnsFactory: () => [
      { type: 'index', width: 60, label: '序号', align: 'center' },
      {
        prop: 'username',
        label: '操作人',
        minWidth: 120,
        align: 'center'
      },
      {
        prop: 'action',
        label: '操作类型',
        minWidth: 120,
        align: 'center',
        formatter: (row: OperationLogItem) => {
          const actionMap: Record<string, { type: string; text: string }> = {
            create: { type: 'success', text: '新增' },
            update: { type: 'warning', text: '修改' },
            delete: { type: 'danger', text: '删除' }
          }
          const config = actionMap[row.action || '']
          if (!config) return row.action || '-'
          return h(ElTag, { type: config.type as 'success' | 'warning' | 'danger' }, () => config.text)
        }
      },
      {
        prop: 'resource',
        label: '资源',
        minWidth: 140,
        align: 'center',
        showOverflowTooltip: true
      },
      {
        prop: 'method',
        label: 'HTTP 方法',
        width: 110,
        align: 'center',
        formatter: (row: OperationLogItem) => {
          if (!row.method) return '-'
          return h(ElTag, null, () => row.method!)
        }
      },
      {
        prop: 'ipAddress',
        label: 'IP 地址',
        minWidth: 140,
        align: 'center'
      },
      {
        prop: 'statusCode',
        label: '状态码',
        width: 90,
        align: 'center'
      },
      {
        prop: 'durationMs',
        label: '耗时',
        width: 90,
        align: 'center',
        formatter: (row: OperationLogItem) => {
          return row.durationMs != null ? `${row.durationMs}ms` : '-'
        }
      },
      {
        prop: 'result',
        label: '结果',
        width: 80,
        align: 'center',
        formatter: (row: OperationLogItem) => {
          const isSuccess = row.result === 1
          return h(
            ElTag,
            { type: isSuccess ? 'success' : 'danger' as const },
            () => isSuccess ? '成功' : '失败'
          )
        }
      },
      {
        prop: 'createdAt',
        label: '操作时间',
        width: 180,
        align: 'center',
        sortable: true
      },
      {
        prop: 'operation',
        label: '操作',
        width: 80,
        align: 'center',
        fixed: 'right',
        formatter: (row: OperationLogItem) =>
          h(NuistButtonTable, {
            type: 'view',
            onClick: () => showDrawer(row)
          })
      }
    ]
  }
})

/**
 * 搜索处理
 */
const handleSearch = () => {
  const params: Partial<Api.Log.OperationLogSearchParams> = {
    username: searchForm.value.username,
    method: searchForm.value.method,
    resource: searchForm.value.resource,
    result: searchForm.value.result
  }
  // 处理日期范围
  if (searchForm.value.datetimerange && searchForm.value.datetimerange.length === 2) {
    params.startDate = searchForm.value.datetimerange[0]
    params.endDate = searchForm.value.datetimerange[1]
  }
  replaceSearchParams(params)
  getData()
}

/**
 * 打开抽屉查看详情
 */
const showDrawer = (row: OperationLogItem) => {
  currentLogData.value = row
  nextTick(() => {
    drawerVisible.value = true
  })
}
</script>
