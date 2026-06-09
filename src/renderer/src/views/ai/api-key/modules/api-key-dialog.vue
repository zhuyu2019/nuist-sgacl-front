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
        <ElInput v-model="form.displayName" placeholder="不填默认使用模型名称" />
      </ElFormItem>

      <ElFormItem label="模型" prop="model">
        <ElInput v-model="form.model" placeholder="请输入模型名称" />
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
          :max="1000000"
          :step="1024"
          placeholder="上下文长度"
          style="width: 200px"
        />
        <span class="ml-2 text-gray-400">tokens</span>
      </ElFormItem>

      <ElFormItem label="设为默认">
        <ElSwitch v-model="form.isDefault" />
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
import { ElMessage } from 'element-plus'

defineOptions({ name: 'ApiKeyDialog' })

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
const DEFAULT_CONTEXT_LENGTH = 4096
const DEEPSEEK_V4_CONTEXT_LENGTH = 1000000

const form = reactive({
  providerId: undefined as string | undefined,
  apiKey: '',
  displayName: '',
  model: '',
  supportImage: false,
  supportVideo: false,
  supportDocument: false,
  enableThinking: false,
  contextLength: DEFAULT_CONTEXT_LENGTH,
  isDefault: false
})

const rules = computed(() => ({
  providerId: [{ required: true, message: '请选择AI提供商', trigger: 'change' }],
  apiKey:
    props.type === 'add' ? [{ required: true, message: '请输入API Key', trigger: 'blur' }] : []
}))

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
    form.model = props.rowData.model || ''
    form.supportImage = props.rowData.supportImage === 1
    form.supportVideo = props.rowData.supportVideo === 1
    form.supportDocument = props.rowData.supportDocument === 1
    form.enableThinking = props.rowData.enableThinking === 1
    form.contextLength = props.rowData.contextLength || DEFAULT_CONTEXT_LENGTH
    form.isDefault = props.rowData.isDefault === 1
  } else if (props.type === 'add' && props.providerId) {
    form.providerId = props.providerId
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
      form.model = ''
      form.supportImage = false
      form.supportVideo = false
      form.supportDocument = false
      form.enableThinking = false
      form.contextLength = DEFAULT_CONTEXT_LENGTH
      form.isDefault = false
    }
  }
)

watch(
  () => form.model,
  (model) => {
    if (/^deepseek-v4(?:-|$)/i.test(String(model || '').trim()) && form.contextLength < DEEPSEEK_V4_CONTEXT_LENGTH) {
      form.contextLength = DEEPSEEK_V4_CONTEXT_LENGTH
    }
  }
)

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate()

  submitting.value = true
  try {
    const params = {
      providerId: form.providerId!,
      apiKey: form.apiKey,
      displayName: form.displayName || undefined,
      model: form.model || undefined,
      supportImage: form.supportImage ? 1 : 0,
      supportVideo: form.supportVideo ? 1 : 0,
      supportDocument: form.supportDocument ? 1 : 0,
      enableThinking: form.enableThinking ? 1 : 0,
      contextLength: form.contextLength,
      isDefault: form.isDefault ? 1 : 0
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
