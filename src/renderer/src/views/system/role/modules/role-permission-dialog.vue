<template>
  <ElDialog
    v-model="visible"
    title="菜单权限"
    width="520px"
    align-center
    class="el-dialog-border"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <ElScrollbar height="42vh">
      <ElTree
        ref="treeRef"
        :data="menuTree"
        show-checkbox
        node-key="id"
        :default-expand-all="isExpandAll"
        :props="defaultProps"
        @check="handleTreeCheck"
      >
        <template #default="{ data }">
          <span>{{ formatMenuTitle(data.title || data.menuName) }}</span>
        </template>
      </ElTree>
    </ElScrollbar>
    <template #footer>
      <ElButton @click="toggleExpandAll">{{ isExpandAll ? '全部收起' : '全部展开' }}</ElButton>
      <ElButton @click="toggleSelectAll" style="margin-left: 8px">{{
        isSelectAll ? '取消全选' : '全部选择'
      }}</ElButton>
      <ElButton type="primary" :loading="saving" @click="savePermission">保存</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchGetMenuTree, fetchGetRoleMenus, fetchAssignRoleMenus } from '@/api/system-manage'
import { formatMenuTitle } from '@/utils/router'

type RoleListItem = Api.SystemManage.RoleListItem
type MenuTreeItem = Api.SystemManage.MenuTreeItem

interface Props {
  modelValue: boolean
  roleData?: RoleListItem
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
  (e: 'success'): void
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  roleData: undefined
})

const emit = defineEmits<Emits>()

const treeRef = ref()
const isExpandAll = ref(true)
const isSelectAll = ref(false)
const menuTree = ref<MenuTreeItem[]>([])
const saving = ref(false)

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const defaultProps = {
  children: 'children',
  label: 'menuName'
}

/**
 * 加载菜单树
 */
const loadMenuTree = async () => {
  try {
    const res = await fetchGetMenuTree()
    menuTree.value = res || []
  } catch (error) {
    console.error('获取菜单树失败:', error)
  }
}

/**
 * 加载角色已有的菜单权限
 */
const loadRoleMenus = async () => {
  if (!props.roleData?.roleId) return
  try {
    const res = await fetchGetRoleMenus(props.roleData.roleId)
    const menuIds = res || []
    nextTick(() => {
      treeRef.value?.setCheckedKeys(menuIds)
      handleTreeCheck()
    })
  } catch (error) {
    console.error('获取角色菜单权限失败:', error)
  }
}

watch(
  () => props.modelValue,
  async (newVal) => {
    if (newVal && props.roleData) {
      await loadMenuTree()
      await loadRoleMenus()
    }
  }
)

const handleClose = () => {
  visible.value = false
  treeRef.value?.setCheckedKeys([])
  menuTree.value = []
}

const savePermission = async () => {
  if (!props.roleData?.roleId) {
    ElMessage.error('角色ID不存在')
    return
  }
  const tree = treeRef.value
  if (!tree) return

  saving.value = true
  try {
    const checkedKeys = tree.getCheckedKeys()
    const halfCheckedKeys = tree.getHalfCheckedKeys()
    const allKeys = [...checkedKeys, ...halfCheckedKeys]
    await fetchAssignRoleMenus(props.roleData.roleId, allKeys)
    ElMessage.success('权限保存成功')
    emit('success')
    handleClose()
  } catch (error) {
    console.error('保存权限失败:', error)
  } finally {
    saving.value = false
  }
}

const toggleExpandAll = () => {
  const tree = treeRef.value
  if (!tree) return
  const nodes = tree.store.nodesMap
  Object.values(nodes).forEach((node: any) => {
    node.expanded = !isExpandAll.value
  })
  isExpandAll.value = !isExpandAll.value
}

const toggleSelectAll = () => {
  const tree = treeRef.value
  if (!tree) return
  if (!isSelectAll.value) {
    const allKeys = getAllNodeKeys(menuTree.value)
    tree.setCheckedKeys(allKeys)
  } else {
    tree.setCheckedKeys([])
  }
  isSelectAll.value = !isSelectAll.value
}

const getAllNodeKeys = (nodes: MenuTreeItem[]): string[] => {
  const keys: string[] = []
  const traverse = (nodeList: MenuTreeItem[]): void => {
    nodeList.forEach((node) => {
      keys.push(node.id)
      if (node.children?.length) traverse(node.children)
    })
  }
  traverse(nodes)
  return keys
}

const handleTreeCheck = () => {
  const tree = treeRef.value
  if (!tree) return
  const checkedKeys = tree.getCheckedKeys()
  const allKeys = getAllNodeKeys(menuTree.value)
  isSelectAll.value = checkedKeys.length === allKeys.length && allKeys.length > 0
}
</script>
