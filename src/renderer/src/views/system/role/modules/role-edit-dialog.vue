<template>
  <ElDialog
    v-model="visible"
    :title="dialogType === 'add' ? '新增角色' : '编辑角色'"
    width="780px"
    align-center
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="角色名称" prop="roleName">
            <ElInput v-model="form.roleName" placeholder="请输入角色名称" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="角色编码" prop="roleCode">
            <ElInput
              v-model="form.roleCode"
              placeholder="请输入角色编码"
              :disabled="dialogType === 'edit'"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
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
        <ElCol :span="12">
          <ElFormItem label="启用">
            <ElSwitch v-model="form.enabled" />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElFormItem label="描述" prop="description">
        <ElInput
          v-model="form.description"
          type="textarea"
          :rows="3"
          placeholder="请输入角色描述"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="handleClose">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchCreateRole, fetchUpdateRole } from '@/api/system-manage'
import type { FormInstance, FormRules } from 'element-plus'

type RoleListItem = Api.SystemManage.RoleListItem

interface Props {
  modelValue: boolean
  dialogType: 'add' | 'edit'
  roleData?: RoleListItem
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
  (e: 'success'): void
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  dialogType: 'add',
  roleData: undefined
})

const emit = defineEmits<Emits>()

const formRef = ref<FormInstance>()
const submitting = ref(false)

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const rules = reactive<FormRules>({
  roleName: [
    { required: true, message: '请输入角色名称', trigger: 'blur' },
    { min: 2, max: 20, message: '长度在 2 到 20 个字符', trigger: 'blur' }
  ],
  roleCode: [
    { required: true, message: '请输入角色编码', trigger: 'blur' },
    { min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }
  ],
  description: [{ required: true, message: '请输入角色描述', trigger: 'blur' }]
})

const form = reactive({
  roleId: '',
  roleName: '',
  roleCode: '',
  description: '',
  sortOrder: 0,
  enabled: true
})

watch(
  () => props.modelValue,
  (newVal) => {
    if (newVal) initForm()
  }
)

watch(
  () => props.roleData,
  (newData) => {
    if (newData && props.modelValue) initForm()
  },
  { deep: true }
)

const initForm = () => {
  if (props.dialogType === 'edit' && props.roleData) {
    Object.assign(form, {
      roleId: props.roleData.roleId || '',
      roleName: props.roleData.roleName || '',
      roleCode: props.roleData.roleCode || '',
      description: props.roleData.description || '',
      sortOrder: props.roleData.sortOrder || 0,
      enabled: props.roleData.enabled !== false
    })
  } else {
    Object.assign(form, {
      roleId: '',
      roleName: '',
      roleCode: '',
      description: '',
      sortOrder: 0,
      enabled: true
    })
  }
}

const handleClose = () => {
  visible.value = false
  formRef.value?.resetFields()
}

const handleSubmit = async () => {
  if (!formRef.value) return

  try {
    await formRef.value.validate()
    submitting.value = true

    if (props.dialogType === 'add') {
      await fetchCreateRole({
        roleName: form.roleName,
        roleCode: form.roleCode,
        description: form.description,
        sortOrder: form.sortOrder,
        enabled: form.enabled
      })
      ElMessage.success('新增成功')
    } else {
      await fetchUpdateRole(form.roleId, {
        roleName: form.roleName,
        roleCode: form.roleCode,
        description: form.description,
        sortOrder: form.sortOrder,
        enabled: form.enabled
      })
      ElMessage.success('修改成功')
    }

    emit('success')
    handleClose()
  } catch (error: any) {
    if (error?.message) {
      console.error('提交失败:', error)
    }
  } finally {
    submitting.value = false
  }
}
</script>
