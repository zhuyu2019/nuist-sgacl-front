<template>
  <ElDialog
    v-model="dialogVisible"
    :title="type === 'add' ? '新增 API Key' : '编辑 API Key'"
    width="600px"
    @opened="handleOpened"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElFormItem label="AI提供商" prop="providerId">
        <ElSelect
          v-model="form.providerId"
          placeholder="请选择AI提供商"
          style="width: 100%"
          :disabled="type === 'add' && !!providerId"
        >
          <ElOption
            v-for="item in providerList"
            :key="item.id"
            :label="item.displayName"
            :value="item.id"
          />
        </ElSelect>
      </ElFormItem>

      <ElFormItem label="API Key" prop="apiKey">
        <ElInput
          v-model="form.apiKey"
          type="password"
          show-password
          :placeholder="type === 'edit' ? '不修改可留空' : '请输入API Key'"
        />
      </ElFormItem>

      <ElFormItem label="显示名称" prop="displayName">
        <ElInput v-model="form.displayName" placeholder="不填默认使用默认模型名称" />
      </ElFormItem>

      <ElFormItem label="默认模型" prop="defaultModel">
        <ElInput v-model="form.defaultModel" placeholder="可选；对话框中仍可切换实际模型" />
      </ElFormItem>

      <ElFormItem label="推理内容">
        <ElSelect v-model="form.reasoningContentMode" style="width: 200px">
          <ElOption label="自动兼容" value="auto" />
          <ElOption label="回传 reasoning_content" value="include" />
          <ElOption label="不回传" value="omit" />
        </ElSelect>
      </ElFormItem>

      <ElFormItem label="能力支持">
        <ElSpace wrap>
          <ElCheckbox v-model="form.supportImage">图片理解</ElCheckbox>
          <ElCheckbox v-model="form.supportVideo">视频理解</ElCheckbox>
          <ElCheckbox v-model="form.supportDocument">文档理解</ElCheckbox>
          <ElCheckbox v-model="form.enableThinking">开启思考</ElCheckbox>
        </ElSpace>
      </ElFormItem>

      <ElFormItem label="上下文长度" prop="contextLength">
        <ElInputNumber
          v-model="form.contextLength"
          :min="1024"
          :max="1048576"
          :step="1024"
          placeholder="上下文长度"
          style="width: 200px"
        />
        <span class="ml-2 text-gray-400">tokens</span>
      </ElFormItem>

      <ElFormItem label="设为默认">
        <ElSwitch v-model="form.isDefaultKey" />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="dialogVisible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" v-ripple @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchGetProviderList, fetchCreateApiKey, fetchUpdateApiKey } from '@/api/ai-chat'
import {
  inferAgentContextLength,
  normalizeAgentReasoningContentMode,
  resolveAgentProviderProfile
} from '@shared/agent-provider-profiles'
import { ElMessage } from 'element-plus'

defineOptions({ name: 'ApiKeyDialog' })

const KNOWN_DEFAULT_MODELS = ['gpt-4o-mini', 'deepseek-v4-pro', 'mimo-v2.5-pro']

const props = defineProps<{
  visible: boolean
  type: 'add' | 'edit'
  rowData?: Api.AiManage.ApiKeyItem
  providerId?: string
}>()

const emit = defineEmits<{
  'update:visible': [val: boolean]
  success: []
}>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const providerList = ref<Api.AiManage.ProviderItem[]>([])
const submitting = ref(false)
const formRef = ref()

const form = reactive({
  providerId: undefined as string | undefined,
  apiKey: '',
  displayName: '',
  defaultModel: '',
  reasoningContentMode: 'auto',
  supportImage: false,
  supportVideo: false,
  supportDocument: false,
  enableThinking: false,
  contextLength: 4096,
  isDefaultKey: false
})

const rules = computed(() => ({
  providerId: [{ required: true, message: '请选择AI提供商', trigger: 'change' }],
  apiKey:
    props.type === 'add' ? [{ required: true, message: '请输入API Key', trigger: 'blur' }] : []
}))

const selectedProvider = computed(() =>
  providerList.value.find((item) => item.id === form.providerId)
)

const selectedProfile = computed(() =>
  resolveAgentProviderProfile({
    profileId: selectedProvider.value?.profileId,
    name: selectedProvider.value?.name,
    baseUrl: selectedProvider.value?.apiBaseUrl,
    model: selectedProvider.value?.profileId ? undefined : form.defaultModel
  })
)

const handleOpened = async () => {
  try {
    const res = await fetchGetProviderList()
    providerList.value = res.records || []
  } catch (error) {
    console.error('获取提供商列表失败:', error)
  }

  if (props.type === 'edit' && props.rowData) {
    form.providerId = props.rowData.providerId
    form.displayName = props.rowData.displayName || ''
    form.defaultModel = props.rowData.defaultModel || ''
    form.reasoningContentMode = props.rowData.reasoningContentMode || 'auto'
    form.supportImage = props.rowData.supportImage === 1
    form.supportVideo = props.rowData.supportVideo === 1
    form.supportDocument = props.rowData.supportDocument === 1
    form.enableThinking = props.rowData.enableThinking === 1
    form.contextLength = props.rowData.contextLength || 4096
    form.isDefaultKey = props.rowData.isDefaultKey === 1
  } else if (props.type === 'add' && props.providerId) {
    form.providerId = props.providerId
    applyProfileDefaults(true)
  } else if (props.type === 'add') {
    applyProfileDefaults(true)
  }

  nextTick(() => {
    formRef.value?.clearValidate()
  })
}

watch(
  () => props.visible,
  (val) => {
    if (!val) {
      form.providerId = undefined
      form.apiKey = ''
      form.displayName = ''
      form.defaultModel = ''
      form.reasoningContentMode = 'auto'
      form.supportImage = false
      form.supportVideo = false
      form.supportDocument = false
      form.enableThinking = false
      form.contextLength = 4096
      form.isDefaultKey = false
    }
  }
)

watch(
  () => form.providerId,
  () => {
    applyProfileDefaults(props.type === 'add', true)
  }
)

watch(
  () => [form.defaultModel, selectedProvider.value?.profileId, selectedProvider.value?.apiBaseUrl],
  () => {
    applyProfileDefaults(false)
  }
)

function applyProfileDefaults(fillModel: boolean, providerChanged = false) {
  const profile = selectedProfile.value
  const model = String(form.defaultModel || '').trim()
  if ((fillModel && !model) || (props.type === 'add' && providerChanged && isKnownDefaultModel(model))) {
    form.defaultModel = profile.defaultModel
  }
  if (!form.displayName || isKnownDefaultModel(form.displayName)) {
    form.displayName = form.defaultModel
  }
  form.reasoningContentMode = normalizeAgentReasoningContentMode(
    form.reasoningContentMode,
    profile
  )
  if (
    props.type === 'add' &&
    (providerChanged || form.reasoningContentMode === 'auto')
  ) {
    form.reasoningContentMode = profile.defaultReasoningContentMode
  }
  if (props.type === 'add') {
    form.enableThinking = profile.id !== 'generic-openai-compatible'
  }
  form.contextLength = inferAgentContextLength({
    contextLength: form.contextLength,
    profileId: selectedProvider.value?.profileId,
    providerName: selectedProvider.value?.name,
    baseUrl: selectedProvider.value?.apiBaseUrl,
    model: form.defaultModel || profile.defaultModel
  })
}

function isKnownDefaultModel(model: string): boolean {
  return KNOWN_DEFAULT_MODELS.some((item) => item.toLowerCase() === model.toLowerCase())
}

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate()

  submitting.value = true
  try {
    const params = {
      providerId: form.providerId!,
      apiKey: form.apiKey,
      displayName: form.displayName || undefined,
      defaultModel: form.defaultModel || undefined,
      reasoningContentMode: form.reasoningContentMode || undefined,
      supportImage: form.supportImage ? 1 : 0,
      supportVideo: form.supportVideo ? 1 : 0,
      supportDocument: form.supportDocument ? 1 : 0,
      enableThinking: form.enableThinking ? 1 : 0,
      contextLength: form.contextLength,
      isDefaultKey: form.isDefaultKey ? 1 : 0
    }

    if (props.type === 'add') {
      await fetchCreateApiKey(params as Api.AiManage.ApiKeyCreate)
      ElMessage.success('创建成功')
    } else if (props.rowData) {
      await fetchUpdateApiKey(props.rowData.id, params)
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
