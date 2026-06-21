<template>
  <ElDialog
    v-model="dialogVisible"
    :title="type === 'add' ? '新增供应商' : '编辑供应商'"
    width="520px"
    @opened="handleOpened"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElFormItem label="标识" prop="name">
        <ElInput v-model="form.name" placeholder="如：openai、deepseek、qwen" />
      </ElFormItem>

      <ElFormItem label="显示名称" prop="displayName">
        <ElInput v-model="form.displayName" placeholder="如：OpenAI、DeepSeek、通义千问" />
      </ElFormItem>

      <ElFormItem label="Provider Profile">
        <ElSelect v-model="form.profileId" placeholder="请选择协议适配" style="width: 100%">
          <ElOption
            v-for="item in providerProfiles"
            :key="item.id"
            :label="item.displayName"
            :value="item.id"
          />
        </ElSelect>
      </ElFormItem>

      <ElFormItem label="API地址" prop="apiBaseUrl">
        <ElInput v-model="form.apiBaseUrl" placeholder="如：https://api.openai.com/v1" />
      </ElFormItem>

      <ElFormItem label="状态">
        <ElSwitch v-model="form.isActive" :active-value="1" :inactive-value="0" />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="dialogVisible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" v-ripple @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchCreateProvider, fetchUpdateProvider } from '@/api/ai-chat'
import { AGENT_PROVIDER_PROFILES, resolveAgentProviderProfile } from '@shared/agent-provider-profiles'
import { ElMessage } from 'element-plus'

defineOptions({ name: 'ProviderDialog' })

const props = defineProps<{
  visible: boolean
  type: 'add' | 'edit'
  rowData?: Api.AiManage.ProviderItem
}>()

const emit = defineEmits<{
  'update:visible': [val: boolean]
  success: []
}>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const submitting = ref(false)
const formRef = ref()

const form = reactive({
  name: '',
  displayName: '',
  profileId: 'generic-openai-compatible',
  apiBaseUrl: '',
  isActive: 1
})

const providerProfiles = Object.values(AGENT_PROVIDER_PROFILES)

const rules = {
  name: [{ required: true, message: '请输入提供商标识', trigger: 'blur' }],
  displayName: [{ required: true, message: '请输入显示名称', trigger: 'blur' }]
}

const handleOpened = () => {
  if (props.type === 'edit' && props.rowData) {
    form.name = props.rowData.name
    form.displayName = props.rowData.displayName || ''
    form.apiBaseUrl = props.rowData.apiBaseUrl || ''
    form.isActive = props.rowData.isActive
    form.profileId = props.rowData.profileId || 'generic-openai-compatible'
  } else if (props.type === 'add') {
    applyProfileDefaults()
  }

  nextTick(() => {
    formRef.value?.clearValidate()
  })
}

watch(
  () => props.visible,
  (val) => {
    if (!val) {
      form.name = ''
      form.displayName = ''
      form.profileId = 'generic-openai-compatible'
      form.apiBaseUrl = ''
      form.isActive = 1
    }
  }
)

watch(
  () => form.profileId,
  (cur, prev) => {
    if (cur && cur !== prev) {
      applyProfileDefaults()
    }
  }
)

function applyProfileDefaults() {
  const profile = resolveAgentProviderProfile({
    profileId: form.profileId,
    name: form.name,
    baseUrl: form.apiBaseUrl
  })
  if (!form.name || form.name === 'openai' || providerProfiles.some((item) => item.id === form.name)) {
    form.name = profile.id === 'generic-openai-compatible' ? 'openai' : profile.id
  }
  if (!form.displayName || providerProfiles.some((item) => item.displayName === form.displayName)) {
    form.displayName = profile.displayName
  }
  if (!form.apiBaseUrl || providerProfiles.some((item) => item.defaultBaseUrl === form.apiBaseUrl)) {
    form.apiBaseUrl = profile.defaultBaseUrl
  }
}

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate()

  submitting.value = true
  try {
    const params = {
      name: form.name,
      displayName: form.displayName || undefined,
      profileId: form.profileId || undefined,
      apiBaseUrl: form.apiBaseUrl || undefined,
      isActive: form.isActive
    }

    if (props.type === 'add') {
      await fetchCreateProvider(params as Api.AiManage.ProviderCreate)
      ElMessage.success('创建成功')
    } else if (props.rowData) {
      await fetchUpdateProvider(props.rowData.id, params)
      ElMessage.success('更新成功')
    }

    dialogVisible.value = false
    emit('success')
  } catch (error) {
    console.error('保存失败:', error)
  } finally {
    submitting.value = false
  }
}
</script>
