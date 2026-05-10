<!-- 用户管理页面 -->
<!-- nuist-full-height 自动计算出页面剩余高度 -->
<!-- nuist-table-card 一个符合系统样式的 class，同时自动撑满剩余高度 -->
<!-- 更多 useTable 使用示例请移步至 功能示例 下面的高级表格示例或者查看官方文档 -->
<!-- useTable 文档：https://www.artd.pro/docs/zh/guide/hooks/use-table.html -->
<template>
  <div class="user-page nuist-full-height">
    <!-- 搜索栏 -->
    <UserSearch v-model="searchForm" @search="handleSearch" @reset="resetSearchParams"></UserSearch>

    <ElCard class="nuist-table-card">
      <!-- 表格头部 -->
      <NuistTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElSpace wrap>
            <ElButton @click="showDialog('add')" v-ripple>新增用户</ElButton>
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

      <!-- 用户弹窗 -->
      <UserDialog
        v-model:visible="dialogVisible"
        :type="dialogType"
        :user-data="currentUserData"
        @submit="handleDialogSubmit"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import { useTable } from '@/hooks/core/useTable'
import { fetchGetUserList, fetchDeleteUser } from '@/api/system-manage'
import UserSearch from './modules/user-search.vue'
import UserDialog from './modules/user-dialog.vue'
import { ElTag, ElMessageBox, ElImage, ElMessage } from 'element-plus'
import { DialogType } from '@/types'

defineOptions({ name: 'User' })

type UserListItem = Api.SystemManage.UserListItem

// 弹窗相关
const dialogType = ref<DialogType>('add')
const dialogVisible = ref(false)
const currentUserData = ref<Partial<UserListItem>>({})

// 选中行
const selectedRows = ref<UserListItem[]>([])

// 搜索表单
const searchForm = ref({
  userName: undefined,
  userGender: undefined,
  userPhone: undefined,
  userEmail: undefined,
  status: '1'
})

// 用户状态配置
const USER_STATUS_CONFIG = {
  '1': { type: 'success' as const, text: '在线' },
  '2': { type: 'info' as const, text: '离线' },
  '3': { type: 'warning' as const, text: '异常' },
  '4': { type: 'danger' as const, text: '注销' }
} as const

/**
 * 获取用户状态配置
 */
const getUserStatusConfig = (status: string) => {
  return (
    USER_STATUS_CONFIG[status as keyof typeof USER_STATUS_CONFIG] || {
      type: 'info' as const,
      text: '未知'
    }
  )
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
    apiFn: fetchGetUserList,
    apiParams: {
      current: 1,
      size: 20,
      ...searchForm.value
    },
    // 自定义分页字段映射，未设置时将使用全局配置 tableConfig.ts 中的 paginationKey
    // paginationKey: {
    //   current: 'pageNum',
    //   size: 'pageSize'
    // },
    columnsFactory: () => [
      { type: 'selection', align: 'center' }, // 勾选列
      { type: 'index', width: 60, label: '序号', align: 'center' }, // 序号
      {
        prop: 'userInfo',
        label: '用户名',
        width: 280,
        align: 'center',
        // visible: false, // 默认是否显示列
        formatter: (row) => {
          const avatarUrl = row.avatar
            ? row.avatar.startsWith('http')
              ? row.avatar
              : `http://localhost:8080${row.avatar}`
            : '/files/system/avatar/default.png'
          return h('div', { class: 'user flex-c justify-center' }, [
            h(ElImage, {
              class: 'size-9.5 rounded-md',
              src: avatarUrl,
              previewSrcList: [avatarUrl],
              // 图片预览是否插入至 body 元素上，用于解决表格内部图片预览样式异常
              previewTeleported: true
            }),
            h('div', { class: 'ml-2 text-left' }, [
              h('p', { class: 'user-name' }, row.userName),
              h('p', { class: 'email' }, row.userEmail)
            ])
          ])
        }
      },
      {
        prop: 'userGender',
        label: '性别',
        sortable: true,
        align: 'center',
        formatter: (row) => {
          const genderMap: Record<string, string> = { '1': '男', '2': '女' }
          return genderMap[row.userGender] || '-'
        }
      },
      { prop: 'realName', label: '姓名', align: 'center' },
      { prop: 'userEmail', label: '邮箱', align: 'center' },
      { prop: 'address', label: '地址', align: 'center' },
      { prop: 'userPhone', label: '手机号', align: 'center' },
      {
        prop: 'status',
        label: '状态',
        align: 'center',
        formatter: (row) => {
          const statusConfig = getUserStatusConfig(row.status)
          return h(ElTag, { type: statusConfig.type }, () => statusConfig.text)
        }
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      {
        prop: 'createTime',
        label: '创建日期',
        sortable: true,
        align: 'center',
        minWith: 300
      },
      
      {
        prop: 'operation',
        label: '操作',
        width: 120,
        align: 'center',
        fixed: 'right', // 固定列
        formatter: (row) =>
          h('div', [
            h(NuistButtonTable, {
              type: 'edit',
              onClick: () => showDialog('edit', row)
            }),
            h(NuistButtonTable, {
              type: 'delete',
              onClick: () => deleteUser(row)
            })
          ])
      }
    ]
  },
  // 数据处理
  transform: {
    // 数据转换器
    dataTransformer: (records) => {
      // 类型守卫检查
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
 * @param params 参数
 */
const handleSearch = (params: Api.SystemManage.UserSearchParams) => {
  replaceSearchParams(params)
  getData()
}

/**
 * 显示用户弹窗
 */
const showDialog = (type: DialogType, row?: UserListItem): void => {
  console.log('打开弹窗:', { type, row })
  dialogType.value = type
  currentUserData.value = row || {}
  nextTick(() => {
    dialogVisible.value = true
  })
}

/**
 * 删除用户
 */
const deleteUser = async (row: UserListItem) => {
  try {
    await ElMessageBox.confirm(`确定要注销用户 "${row.userName}" 吗？`, '注销用户', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'error'
    })
    await fetchDeleteUser(row.id)
    ElMessage.success('注销成功')
    getData()
  } catch (error: any) {
    if (error !== 'cancel') {
      console.error('删除用户失败:', error)
    }
  }
}

/**
 * 处理弹窗提交事件
 */
const handleDialogSubmit = async () => {
  dialogVisible.value = false
  currentUserData.value = {}
  getData()
}

/**
 * 处理表格行选择变化
 */
const handleSelectionChange = (selection: UserListItem[]): void => {
  selectedRows.value = selection
  console.log('选中行数据:', selectedRows.value)
}
</script>
