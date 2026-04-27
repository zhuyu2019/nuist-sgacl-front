<template>
  <ElDialog
    v-model="dialogVisible"
    :title="dialogType === 'add' ? '新增笔记库' : '编辑笔记库'"
    width="780px"
    align-center
    :close-on-click-modal="false"
  >
    <ElForm ref="formRef" :model="formData" :rules="rules" label-width="100px">
      <ElRow :gutter="20">
        <ElCol :span="24">
          <ElFormItem label="笔记库名称" prop="name">
            <ElInput v-model="formData.name" placeholder="请输入笔记库名称" />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="24">
          <ElFormItem label="描述">
            <ElInput
              v-model="formData.description"
              type="textarea"
              :rows="4"
              placeholder="请输入描述"
            />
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
import { fetchCreateNotebook, fetchUpdateNotebook } from '@/api/note-manage'
import type { FormInstance, FormRules } from 'element-plus'

interface Props {
  visible: boolean
  type: string
  notebookData?: Partial<Api.NoteManage.NotebookListItem>
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'submit'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const dialogType = computed(() => props.type)

const formRef = ref<FormInstance>()
const submitting = ref(false)

const formData = reactive({
  name: '',
  description: ''
})

const rules: FormRules = {
  name: [
    { required: true, message: '请输入笔记库名称', trigger: 'blur' },
    { min: 1, max: 100, message: '长度在 1 到 100 个字符', trigger: 'blur' }
  ]
}

const initFormData = () => {
  const isEdit = props.type === 'edit' && props.notebookData
  const row = props.notebookData

  Object.assign(formData, {
    name: isEdit && row ? row.name || '' : '',
    description: isEdit && row ? row.description || '' : ''
  })
}

watch(
  () => [props.visible, props.type, props.notebookData],
  async ([visible]) => {
    if (visible) {
      initFormData()
      nextTick(() => {
        formRef.value?.clearValidate()
      })
    }
  },
  { immediate: true }
)

const handleSubmit = async () => {
  if (!formRef.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    if (dialogType.value === 'add') {
      await fetchCreateNotebook({
        name: formData.name,
        description: formData.description
      })
      ElMessage.success('添加成功')
    } else {
      const notebookId = props.notebookData?.id
      if (!notebookId) {
        ElMessage.error('笔记库ID不存在')
        return
      }
      await fetchUpdateNotebook(notebookId, {
        name: formData.name,
        description: formData.description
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
