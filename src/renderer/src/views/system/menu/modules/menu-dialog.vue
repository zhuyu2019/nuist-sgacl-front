<template>
  <ElDialog
    :title="dialogTitle"
    v-model="visible"
    width="780px"
    align-center
    :close-on-click-modal="false"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElRow :gutter="20">
        <ElCol :span="24">
          <ElFormItem label="上级菜单">
            <ElTreeSelect
              v-model="form.parentId"
              :data="menuTreeOptions"
              :render-after-expand="false"
              check-strictly
              clearable
              placeholder="请选择上级菜单（不选则为顶级菜单）"
              class="w-full"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="菜单名称" prop="menuName">
            <ElInput v-model="form.menuName" placeholder="请输入菜单名称" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="菜单类型" prop="menuType">
            <ElSelect v-model="form.menuType" placeholder="请选择菜单类型" class="w-full">
              <ElOption label="目录" :value="1" />
              <ElOption label="菜单" :value="2" />
              <ElOption label="按钮" :value="3" />
            </ElSelect>
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="路由路径" prop="path">
            <ElInput v-model="form.path" placeholder="请输入路由路径" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="组件路径">
            <ElInput v-model="form.component" placeholder="请输入组件路径" />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="图标">
            <ElInput v-model="form.icon" placeholder="如：ri:user-line" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="排序">
            <ElInputNumber
              v-model="form.sortOrder"
              :min="0"
              controls-position="right"
              class="w-full"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="权限标识">
            <ElInput v-model="form.permission" placeholder="如：system:user:add" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="状态">
            <ElSwitch
              v-model="form.status"
              :active-value="1"
              :inactive-value="0"
              active-text="启用"
              inactive-text="禁用"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="隐藏菜单">
            <ElSwitch
              v-model="form.isHide"
              :active-value="1"
              :inactive-value="0"
              active-text="隐藏"
              inactive-text="显示"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="隐藏标签">
            <ElSwitch
              v-model="form.isHideTab"
              :active-value="1"
              :inactive-value="0"
              active-text="隐藏"
              inactive-text="显示"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>
    </ElForm>
    <template #footer>
      <ElButton @click="handleCancel">取 消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确 定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import type { FormInstance, FormRules } from 'element-plus'

type MenuTreeItem = Api.SystemManage.MenuTreeItem

interface Props {
  visible: boolean
  type?: 'add' | 'edit'
  editData?: MenuTreeItem | any
  menuTree?: MenuTreeItem[]
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'submit', data: any): void
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  type: 'add',
  editData: undefined,
  menuTree: () => []
})

const emit = defineEmits<Emits>()

const formRef = ref<FormInstance>()
const submitting = ref(false)

const visible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const form = reactive({
  id: '',
  parentId: undefined as string | undefined,
  menuName: '',
  menuType: 1 as number,
  path: '',
  component: '',
  icon: '',
  sortOrder: 0,
  status: 1 as number,
  isHide: 0 as number,
  isHideTab: 0 as number,
  permission: ''
})

const rules = reactive<FormRules>({
  menuName: [
    { required: true, message: '请输入菜单名称', trigger: 'blur' },
    { min: 1, max: 50, message: '长度在 1 到 50 个字符', trigger: 'blur' }
  ],
  menuType: [{ required: true, message: '请选择菜单类型', trigger: 'change' }]
})

const dialogTitle = computed(() => {
  return props.type === 'add' ? '新增菜单' : '编辑菜单'
})

const menuTreeOptions = computed(() => {
  const convert = (items: MenuTreeItem[]): any[] => {
    return items.map((item) => ({
      value: item.id,
      label: item.menuName,
      children: item.children?.length ? convert(item.children) : undefined
    }))
  }
  return convert(props.menuTree || [])
})

const resetForm = () => {
  formRef.value?.resetFields()
  Object.assign(form, {
    id: '',
    parentId: undefined,
    menuName: '',
    menuType: 1,
    path: '',
    component: '',
    icon: '',
    sortOrder: 0,
    status: 1,
    isHide: 0,
    isHideTab: 0,
    permission: ''
  })
}

const loadFormData = () => {
  const row = props.editData
  if (!row) {
    resetForm()
    // 如果传入的 editData 有 parentId（表示新增子菜单）
    if (props.editData?.parentId) {
      form.parentId = props.editData.parentId
    }
    return
  }

  Object.assign(form, {
    id: row.id || '',
    parentId: row.parentId,
    menuName: row.menuName || '',
    menuType: row.menuType ?? 1,
    path: row.path || '',
    component: row.component || '',
    icon: row.icon || '',
    sortOrder: row.sortOrder ?? 0,
    status: row.status ?? 1,
    isHide: row.isHide ?? 0,
    isHideTab: row.isHideTab ?? 0,
    permission: row.permission || ''
  })
}

watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      nextTick(() => {
        loadFormData()
        formRef.value?.clearValidate()
      })
    }
  }
)

const handleSubmit = async () => {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
    submitting.value = true
    emit('submit', { ...form })
  } catch {
    // validation error
  } finally {
    submitting.value = false
  }
}

const handleCancel = () => {
  visible.value = false
}

const handleClosed = () => {
  resetForm()
}
</script>
