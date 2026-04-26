<!-- 菜单管理页面 -->
<template>
  <div class="menu-page nuist-full-height">
    <ElCard class="nuist-table-card" :style="{ marginTop: '0' }">
      <!-- 表格头部 -->
      <NuistTableHeader
        :showZebra="false"
        :loading="loading"
        v-model:columns="columnChecks"
        @refresh="getMenuList"
      >
        <template #left>
          <ElButton @click="handleAddMenu" v-ripple> 添加菜单 </ElButton>
          <ElButton @click="toggleExpand" v-ripple>
            {{ isExpanded ? '收起' : '展开' }}
          </ElButton>
        </template>
      </NuistTableHeader>

      <NuistTable
        ref="tableRef"
        rowKey="id"
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :stripe="false"
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
        :default-expand-all="false"
      />

      <!-- 菜单弹窗 -->
      <MenuDialog
        v-model:visible="dialogVisible"
        :type="dialogType"
        :editData="editData"
        :menuTree="menuTree"
        @submit="handleSubmit"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import { useTableColumns } from '@/hooks/core/useTableColumns'
import MenuDialog from './modules/menu-dialog.vue'
import {
  fetchGetMenuTree,
  fetchCreateMenu,
  fetchUpdateMenu,
  fetchDeleteMenu
} from '@/api/system-manage'
import { ElTag, ElMessageBox, ElMessage } from 'element-plus'
import { formatMenuTitle } from '@/utils/router'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'

defineOptions({ name: 'Menus' })

type MenuTreeItem = Api.SystemManage.MenuTreeItem

const loading = ref(false)
const isExpanded = ref(false)
const tableRef = ref()

// 弹窗相关
const dialogVisible = ref(false)
const dialogType = ref<'add' | 'edit'>('add')
const editData = ref<MenuTreeItem | null>(null)

// 数据
const menuTree = ref<MenuTreeItem[]>([])

onMounted(() => {
  getMenuList()
})

const getMenuList = async () => {
  loading.value = true
  try {
    const res = await fetchGetMenuTree()
    menuTree.value = res || []
  } catch (error) {
    console.error('获取菜单失败:', error)
  } finally {
    loading.value = false
  }
}

const getMenuTypeTag = (type: number): 'primary' | 'success' | 'warning' | 'info' | 'danger' => {
  const map: Record<number, any> = { 1: 'info', 2: 'primary', 3: 'warning' }
  return map[type] || 'info'
}

const getMenuTypeText = (type: number): string => {
  const map: Record<number, string> = { 1: '目录', 2: '菜单', 3: '按钮' }
  return map[type] || '未知'
}

const { columnChecks, columns } = useTableColumns(() => [
  {
    prop: 'id',
    label: 'ID',
    width: 170,
    align: 'center',
    showOverflowTooltip: true
  },
  {
    prop: 'menuName',
    label: '菜单名称',
    minWidth: 180,
    align: 'center',
    formatter: (row: MenuTreeItem) => {
      return h('span', formatMenuTitle(row.title || row.menuName))
    }
  },
  {
    prop: 'icon',
    label: '图标',
    width: 70,
    align: 'center',
    formatter: (row: MenuTreeItem) => {
      return row.icon
        ? h(
            'span',
            {
              class:
                'inline-flex items-center justify-center w-10 h-10 rounded-md bg-g-100 text-g-600'
            },
            [h(NuistSvgIcon, { icon: row.icon, class: 'text-2xl' })]
          )
        : null
    }
  },
  {
    prop: 'menuType',
    label: '菜单类型',
    width: 100,
    align: 'center',
    formatter: (row: MenuTreeItem) => {
      return h(ElTag, { type: getMenuTypeTag(row.menuType) }, () => getMenuTypeText(row.menuType))
    }
  },
  {
    prop: 'path',
    label: '路由路径',
    minWidth: 150,
    align: 'center',
    formatter: (row: MenuTreeItem) => row.path || '-'
  },
  {
    prop: 'component',
    label: '组件路径',
    minWidth: 180,
    align: 'center',
    formatter: (row: MenuTreeItem) => row.component || '-'
  },
  {
    prop: 'permission',
    label: '权限标识',
    minWidth: 150,
    align: 'center',
    formatter: (row: MenuTreeItem) => row.permission || '-'
  },
  {
    prop: 'sortOrder',
    label: '排序',
    width: 80,
    align: 'center'
  },
  {
    prop: 'status',
    label: '状态',
    width: 80,
    align: 'center',
    formatter: (row: MenuTreeItem) => {
      return h(ElTag, { type: row.status === 1 ? 'success' : 'danger' }, () =>
        row.status === 1 ? '启用' : '禁用'
      )
    }
  },
  {
    prop: 'operation',
    label: '操作',
    width: 180,
    align: 'center',
    formatter: (row: MenuTreeItem) => {
      return h('div', { class: 'flex justify-center gap-1' }, [
        h(NuistButtonTable, {
          type: 'add',
          onClick: () => handleAddChild(row),
          title: '新增子菜单'
        }),
        h(NuistButtonTable, {
          type: 'edit',
          onClick: () => handleEditMenu(row)
        }),
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDeleteMenu(row)
        })
      ])
    }
  }
])

const tableData = computed(() => menuTree.value)

const handleAddMenu = () => {
  dialogType.value = 'add'
  editData.value = null
  dialogVisible.value = true
}

const handleAddChild = (row: MenuTreeItem) => {
  dialogType.value = 'add'
  editData.value = { parentId: row.id } as any
  dialogVisible.value = true
}

const handleEditMenu = (row: MenuTreeItem) => {
  dialogType.value = 'edit'
  editData.value = row
  dialogVisible.value = true
}

const handleDeleteMenu = async (row: MenuTreeItem) => {
  try {
    await ElMessageBox.confirm(`确定要删除菜单 "${row.menuName}" 吗？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await fetchDeleteMenu(row.id)
    ElMessage.success('删除成功')
    getMenuList()
  } catch (error: any) {
    if (error !== 'cancel') {
      console.error('删除菜单失败:', error)
    }
  }
}

const handleSubmit = async (formData: any) => {
  try {
    if (dialogType.value === 'add') {
      await fetchCreateMenu(formData)
      ElMessage.success('添加成功')
    } else {
      await fetchUpdateMenu(formData.id, formData)
      ElMessage.success('更新成功')
    }
    dialogVisible.value = false
    getMenuList()
  } catch (error) {
    console.error('保存菜单失败:', error)
  }
}

const toggleExpand = () => {
  isExpanded.value = !isExpanded.value
  nextTick(() => {
    if (tableRef.value?.elTableRef && tableData.value) {
      const processRows = (rows: MenuTreeItem[]) => {
        rows.forEach((row) => {
          if (row.children?.length) {
            tableRef.value.elTableRef.toggleRowExpansion(row, isExpanded.value)
            processRows(row.children)
          }
        })
      }
      processRows(tableData.value)
    }
  })
}
</script>
