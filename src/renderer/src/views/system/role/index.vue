<!-- 角色管理页面 -->
<template>
  <div class="nuist-full-height">
    <RoleSearch
      v-show="showSearchBar"
      v-model="searchForm"
      @search="handleSearch"
      @reset="resetSearchParams"
    ></RoleSearch>

    <ElCard class="nuist-table-card" :style="{ 'margin-top': showSearchBar ? '12px' : '0' }">
      <NuistTableHeader
        v-model:columns="columnChecks"
        v-model:showSearchBar="showSearchBar"
        :loading="loading"
        @refresh="refreshData"
      >
        <template #left>
          <ElSpace wrap>
            <ElButton @click="showDialog('add')" v-ripple>新增角色</ElButton>
          </ElSpace>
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
      >
      </NuistTable>
    </ElCard>

    <!-- 角色编辑弹窗 -->
    <RoleEditDialog
      v-model="dialogVisible"
      :dialog-type="dialogType"
      :role-data="currentRoleData"
      @success="refreshData"
    />

    <!-- 菜单权限弹窗 -->
    <RolePermissionDialog
      v-model="permissionDialog"
      :role-data="currentRoleData"
      @success="refreshData"
    />
  </div>
</template>

<script setup lang="ts">
import { useTable } from '@/hooks/core/useTable'
import { fetchGetRoleList, fetchDeleteRole } from '@/api/system-manage'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import RoleSearch from './modules/role-search.vue'
import RoleEditDialog from './modules/role-edit-dialog.vue'
import RolePermissionDialog from './modules/role-permission-dialog.vue'
import { ElTag, ElMessageBox, ElMessage } from 'element-plus'

defineOptions({ name: 'Role' })

type RoleListItem = Api.SystemManage.RoleListItem
type RoleSearchFormParams = Api.SystemManage.RoleSearchParams & {
  daterange?: string[]
}

// 搜索表单
const searchForm = ref<RoleSearchFormParams>({
  roleName: undefined,
  roleCode: undefined,
  description: undefined,
  enabled: undefined,
  daterange: undefined
})

const showSearchBar = ref(false)

const dialogVisible = ref(false)
const permissionDialog = ref(false)
const currentRoleData = ref<RoleListItem | undefined>(undefined)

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
    apiFn: fetchGetRoleList,
    apiParams: {
      current: 1,
      size: 20
    },
    // 排除 apiParams 中的属性
    excludeParams: ['daterange'],
    columnsFactory: () => [
      { type: 'selection', align: 'center' },
      { type: 'index', width: 60, label: '序号', align: 'center' },
      {
        prop: 'roleName',
        label: '角色名称',
        minWidth: 120,
        align: 'center'
      },
      {
        prop: 'roleCode',
        label: '角色编码',
        minWidth: 120,
        align: 'center'
      },
      {
        prop: 'description',
        label: '角色描述',
        minWidth: 150,
        align: 'center',
        showOverflowTooltip: true
      },
      {
        prop: 'sortOrder',
        label: '排序',
        width: 80,
        align: 'center'
      },
      {
        prop: 'enabled',
        label: '角色状态',
        width: 100,
        align: 'center',
        formatter: (row) => {
          const statusConfig = row.enabled
            ? { type: 'success', text: '启用' }
            : { type: 'warning', text: '禁用' }
          return h(
            ElTag,
            { type: statusConfig.type as 'success' | 'warning' },
            () => statusConfig.text
          )
        }
      },
      {
        prop: 'createTime',
        label: '创建日期',
        width: 180,
        align: 'center',
        sortable: true
      },
      {
        prop: 'operation',
        label: '操作',
        width: 180,
        align: 'center',
        fixed: 'right',
        formatter: (row) =>
          h('div', { class: 'flex justify-center gap-1' }, [
            h(NuistButtonTable, {
              type: 'view',
              icon: 'ri:shield-keyhole-line',
              onClick: () => {
                permissionDialog.value = true
                currentRoleData.value = row
              }
            }),
            h(NuistButtonTable, {
              type: 'edit',
              onClick: () => showDialog('edit', row)
            }),
            h(NuistButtonTable, {
              type: 'delete',
              onClick: () => deleteRole(row)
            })
          ])
      }
    ]
  }
})

const dialogType = ref<'add' | 'edit'>('add')

const showDialog = (type: 'add' | 'edit', row?: RoleListItem) => {
  dialogVisible.value = true
  dialogType.value = type
  currentRoleData.value = row
}

/**
 * 搜索处理
 * @param params 搜索参数
 */
const handleSearch = (params: RoleSearchFormParams) => {
  // 处理日期区间参数，把 daterange 转换为 startTime 和 endTime
  const { daterange, ...filtersParams } = params
  const [startTime, endTime] = Array.isArray(daterange) ? daterange : [null, null]

  replaceSearchParams({ ...filtersParams, startTime, endTime })
  getData()
}

const deleteRole = async (row: RoleListItem) => {
  try {
    await ElMessageBox.confirm(`确定删除角色"${row.roleName}"吗？此操作不可恢复！`, '删除确认', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await fetchDeleteRole(row.roleId)
    ElMessage.success('删除成功')
    refreshData()
  } catch (error: any) {
    if (error !== 'cancel') {
      console.error('删除角色失败:', error)
    }
  }
}
</script>
