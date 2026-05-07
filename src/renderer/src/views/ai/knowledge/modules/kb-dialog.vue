<template>
  <ElDialog
    v-model="visible"
    :title="type === 'add' ? '新建知识库' : '编辑知识库'"
    width="420px"
    :close-on-click-modal="false"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="80px">
      <ElFormItem label="名称" prop="name">
        <ElInput v-model="form.name" placeholder="请输入知识库名称" maxlength="100" />
      </ElFormItem>
      <ElFormItem label="描述" prop="description">
        <ElInput
          v-model="form.description"
          type="textarea"
          :rows="3"
          placeholder="可选描述"
          maxlength="500"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确认</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchCreateKnowledge, fetchUpdateKnowledge } from '@/api/knowledge'
import { ElMessage } from 'element-plus'
import type { FormInstance } from 'element-plus'

const props = defineProps<{
  visible: boolean
  type: 'add' | 'edit'
  rowData?: Api.Knowledge.KnowledgeItem
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'success'): void
}>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val),
})

const formRef = ref<FormInstance>()
const submitting = ref(false)

const form = reactive({
  name: '',
  description: '',
})

const rules = {
  name: [{ required: true, message: '请输入知识库名称', trigger: 'blur' }],
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      if (props.type === 'edit' && props.rowData) {
        form.name = props.rowData.name
        form.description = props.rowData.description
      } else {
        form.name = ''
        form.description = ''
      }
    }
  }
)

const handleSubmit = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    if (props.type === 'add') {
      await fetchCreateKnowledge({ name: form.name, description: form.description || undefined })
    } else {
      await fetchUpdateKnowledge(props.rowData!.id, { name: form.name, description: form.description || undefined })
    }
    ElMessage.success(props.type === 'add' ? '创建成功' : '更新成功')
    visible.value = false
    emit('success')
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}
</script>
