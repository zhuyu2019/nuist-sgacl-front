<template>
  <ElDialog
    v-model="dialogVisible"
    :title="type === 'add' ? '新增 API Key' : '编辑 API Key'"
    width="520px"
    @opened="handleOpened"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElFormItem label="AI提供商" prop="providerId">
        <ElSelect v-model="form.providerId" placeholder="请选择AI提供商" style="width: 100%">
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
          placeholder="请输入API Key"
        />
      </ElFormItem>

      <ElFormItem label="模型" prop="model">
        <ElInput v-model="form.model" placeholder="留空使用提供商默认模型" />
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
  model: '',
  isDefault: false
})

const rules = {
  providerId: [{ required: true, message: '请选择AI提供商', trigger: 'change' }],
  apiKey: [{ required: true, message: '请输入API Key', trigger: 'blur' }]
}

const handleOpened = async () => {
  try {
    const res = await fetchGetProviderList()
    providerList.value = res.records || []
  } catch (error) {
    console.error('获取提供商列表失败:', error)
  }

  if (props.type === 'edit' && props.rowData) {
    form.providerId = props.rowData.providerId
    form.model = props.rowData.model || ''
    form.isDefault = props.rowData.isDefault === 1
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
      form.model = ''
      form.isDefault = false
    }
  }
)

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate()

  submitting.value = true
  try {
    const params = {
      providerId: Number(form.providerId!),
      apiKey: form.apiKey,
      model: form.model || undefined,
      isDefault: form.isDefault ? 1 : 0
    } as Api.AiManage.ApiKeyCreate

    if (props.type === 'add') {
      await fetchCreateApiKey(params)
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
