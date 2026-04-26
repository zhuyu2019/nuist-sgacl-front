<template>
  <ElDialog
    v-model="dialogVisible"
    :title="dialogType === 'add' ? '添加用户' : '编辑用户'"
    width="780px"
    align-center
    :close-on-click-modal="false"
  >
    <ElForm ref="formRef" :model="formData" :rules="rules" label-width="80px">
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="用户名" prop="userName">
            <ElInput
              v-model="formData.userName"
              placeholder="请输入用户名"
              :disabled="dialogType === 'edit'"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="姓名" prop="realName">
            <ElInput v-model="formData.realName" placeholder="请输入姓名" />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="手机号" prop="phone">
            <ElInput v-model="formData.phone" placeholder="请输入手机号" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="邮箱" prop="email">
            <ElInput v-model="formData.email" placeholder="请输入邮箱" />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="性别" prop="gender">
            <ElSelect v-model="formData.gender" placeholder="请选择性别" class="w-full">
              <ElOption
                v-for="item in genderOptions"
                :key="item.value"
                :label="item.label"
                :value="Number(item.value)"
              />
            </ElSelect>
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="地址">
            <ElInput v-model="formData.address" placeholder="请输入地址" />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="24">
          <ElFormItem label="角色" prop="roleIds">
            <ElSelect v-model="formData.roleIds" multiple placeholder="请选择角色" class="w-full">
              <ElOption
                v-for="role in roleList"
                :key="role.roleId"
                :value="role.roleId"
                :label="role.roleName"
              />
            </ElSelect>
          </ElFormItem>
        </ElCol>
      </ElRow>
    </ElForm>
    <template #footer>
      <div class="dialog-footer">
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="handleSubmit">提交</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchGetRoleList, fetchCreateUser, fetchUpdateUser } from '@/api/system-manage'
import { useDict } from '@/hooks/core/useDict'
import type { FormInstance, FormRules } from 'element-plus'

interface Props {
  visible: boolean
  type: string
  userData?: Partial<Api.SystemManage.UserListItem>
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'submit'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

// 性别字典
const { dictOptions: genderOptions, load: loadGenderDict } = useDict('sys_user_gender')

// 角色列表数据
const roleList = ref<Api.SystemManage.RoleListItem[]>([])
const submitting = ref(false)

/**
 * 获取角色列表
 */
const loadRoleList = async () => {
  try {
    const res = await fetchGetRoleList({ current: 1, size: 100 })
    roleList.value = res.records || []
  } catch (error) {
    console.error('获取角色列表失败:', error)
  }
}

// 对话框显示控制
const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const dialogType = computed(() => props.type)

// 表单实例
const formRef = ref<FormInstance>()

// 表单数据
const formData = reactive({
  userName: '',
  realName: '',
  phone: '',
  email: '',
  gender: 1 as number,
  address: '',
  roleIds: [] as string[]
})

// 表单验证规则
const rules: FormRules = {
  userName: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    { min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }
  ],
  phone: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号格式', trigger: 'blur' }
  ],
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '请输入正确的邮箱格式', trigger: 'blur' }
  ],
  gender: [{ required: true, message: '请选择性别', trigger: 'change' }],
  roleIds: [{ required: true, message: '请选择角色', trigger: 'change' }]
}

/**
 * 初始化表单数据
 */
const initFormData = () => {
  const isEdit = props.type === 'edit' && props.userData
  const row = props.userData

  const genderMap: Record<string, number> = { '0': 0, '1': 1, '2': 2 }
  Object.assign(formData, {
    userName: isEdit && row ? row.userName || '' : '',
    realName: isEdit && row ? row.realName || '' : '',
    phone: isEdit && row ? row.userPhone || '' : '',
    email: isEdit && row ? row.userEmail || '' : '',
    gender: isEdit && row ? (genderMap[row.userGender || '1'] ?? 1) : 1,
    address: isEdit && row ? row.address || '' : '',
    roleIds:
      isEdit && row
        ? (row.userRoles || [])
            .map((name: string) => {
              const role = roleList.value.find((r) => r.roleName === name)
              return role ? role.roleId : ''
            })
            .filter((id: string) => id)
        : []
  })
}

/**
 * 监听对话框状态变化
 */
watch(
  () => [props.visible, props.type, props.userData],
  async ([visible]) => {
    if (visible) {
      await loadGenderDict()
      await loadRoleList()
      initFormData()
      nextTick(() => {
        formRef.value?.clearValidate()
      })
    }
  },
  { immediate: true }
)

/**
 * 提交表单
 */
const handleSubmit = async () => {
  if (!formRef.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    if (dialogType.value === 'add') {
      await fetchCreateUser({
        userName: formData.userName,
        realName: formData.realName,
        phone: formData.phone,
        email: formData.email,
        gender: formData.gender,
        address: formData.address,
        roleIds: formData.roleIds
      })
      ElMessage.success('添加成功')
    } else {
      const userId = props.userData?.id
      if (!userId) {
        ElMessage.error('用户ID不存在')
        return
      }
      await fetchUpdateUser(userId, {
        realName: formData.realName,
        phone: formData.phone,
        email: formData.email,
        gender: formData.gender,
        address: formData.address,
        roleIds: formData.roleIds
      })
      ElMessage.success('更新成功')
    }
    dialogVisible.value = false
    emit('submit')
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}
</script>
