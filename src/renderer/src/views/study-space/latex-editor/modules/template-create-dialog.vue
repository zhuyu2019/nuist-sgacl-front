<template>
  <ElDialog
    v-model="dialogVisible"
    title="新增模板"
    width="480px"
    align-center
    :close-on-click-modal="false"
    @open="resetForm"
  >
    <ElForm ref="formRef" :model="formData" :rules="rules" label-width="80px">
      <ElFormItem label="模板名称" prop="name">
        <ElInput v-model="formData.name" placeholder="请输入模板名称" />
      </ElFormItem>
      <ElFormItem label="描述" prop="description">
        <ElInput
          v-model="formData.description"
          type="textarea"
          :rows="3"
          placeholder="请输入模板描述（可选）"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="dialogVisible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">创建并编辑</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchCreateLatexTemplate } from '@/api/latex-manage'
import type { FormInstance, FormRules } from 'element-plus'

interface Props {
  visible: boolean
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'created', templateId: string): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const formRef = ref<FormInstance>()
const submitting = ref(false)

const formData = reactive({
  name: '',
  description: ''
})

const rules: FormRules = {
  name: [
    { required: true, message: '请输入模板名称', trigger: 'blur' },
    { min: 1, max: 200, message: '长度在 1 到 200 个字符', trigger: 'blur' }
  ]
}

const resetForm = () => {
  formData.name = ''
  formData.description = ''
  nextTick(() => formRef.value?.clearValidate())
}

const handleSubmit = async () => {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const res = await fetchCreateLatexTemplate({
      name: formData.name,
      description: formData.description || undefined
    })
    ElMessage.success('模板创建成功')
    dialogVisible.value = false
    emit('created', res.id)
  } catch (error) {
    console.error('创建模板失败:', error)
  } finally {
    submitting.value = false
  }
}
</script>
