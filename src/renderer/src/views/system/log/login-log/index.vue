<!-- 登录日志页面 -->
<template>
  <div class="login-log-page nuist-full-height">
    <!-- 搜索栏 -->
    <LoginLogSearch v-model="searchForm" @search="handleSearch" @reset="resetSearchParams" />

    <ElCard class="nuist-table-card">
      <!-- 表格头部 -->
      <NuistTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <span class="text-sm text-g-600">共 {{ pagination.total }} 条记录</span>
        </template>
      </NuistTableHeader>

      <!-- 表格 -->
      <NuistTable
        :loading="loading"
        :data="data"
        :columns="columns"
        :pagination="pagination"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      />
    </ElCard>

    <LoginLogDrawer v-model:visible="drawerVisible" :log-data="currentLogData" />
  </div>
</template>

<script setup lang="ts">
import { useTable } from '@/hooks/core/useTable'
import { fetchLoginLogList } from '@/api/log'
import LoginLogSearch from './modules/login-log-search.vue'
import LoginLogDrawer from './modules/login-log-drawer.vue'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import { ElTag } from 'element-plus'

defineOptions({ name: 'LoginLog' })

type LoginLogItem = Api.Log.LoginLogItem

/** 搜索表单（使用 Partial 因为 current/size 由 useTable 管理） */
type LoginLogSearchForm = Partial<Api.Log.LoginLogSearchParams> & {
  datetimerange?: string[]
}

const searchForm = ref<LoginLogSearchForm>({
  username: undefined,
  ipAddress: undefined,
  status: undefined,
  datetimerange: undefined
})

/** 抽屉详情 */
const drawerVisible = ref(false)
const currentLogData = ref<LoginLogItem | null>(null)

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
    apiFn: fetchLoginLogList,
    apiParams: {
      current: 1,
      size: 20
    },
    excludeParams: ['datetimerange'],
    columnsFactory: () => [
      { type: 'index', width: 60, label: '序号', align: 'center' },
      {
        label: '用户名',
        prop: 'username',
        minWidth: 120,
        align: 'center'
      },
      {
        label: '登录 IP',
        prop: 'ipAddress',
        minWidth: 140,
        align: 'center'
      },
      {
        label: '登录时间',
        prop: 'loginTime',
        minWidth: 170,
        align: 'center',
        sortable: true,
        formatter: (row: LoginLogItem) =>
          row.loginTime ? new Date(row.loginTime).toLocaleString() : '-'
      },
      {
        label: '状态',
        prop: 'status',
        minWidth: 80,
        align: 'center',
        formatter: (row: LoginLogItem) =>
          h(ElTag, { type: row.status === 1 ? 'success' : 'danger' }, () =>
            row.status === 1 ? '成功' : '失败'
          )
      },
      {
        label: '消息',
        prop: 'message',
        minWidth: 200,
        align: 'center',
        showOverflowTooltip: true
      },
      {
        prop: 'operation',
        label: '操作',
        width: 80,
        align: 'center',
        fixed: 'right',
        formatter: (row: LoginLogItem) =>
          h(NuistButtonTable, {
            type: 'view',
            onClick: () => showDrawer(row)
          })
      }
    ]
  },
  transform: {
    dataTransformer: (records) => {
      if (!Array.isArray(records)) {
        return []
      }
      return records
    }
  }
})

/**
 * 搜索处理
 */
const handleSearch = () => {
  const params: Partial<Api.Log.LoginLogSearchParams> = {
    username: searchForm.value.username,
    ipAddress: searchForm.value.ipAddress,
    status: searchForm.value.status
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
const showDrawer = (row: LoginLogItem) => {
  currentLogData.value = row
  nextTick(() => {
    drawerVisible.value = true
  })
}
</script>
