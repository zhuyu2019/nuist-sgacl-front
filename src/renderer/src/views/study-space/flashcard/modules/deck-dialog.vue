<template>
  <ElDialog
    v-model="dialogVisible"
    :title="type === 'add' ? '新增牌组' : '编辑牌组'"
    width="480px"
    @opened="handleOpened"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="80px">
      <ElFormItem label="名称" prop="name">
        <ElInput v-model="form.name" placeholder="如：英语单词、数据结构" maxlength="100" />
      </ElFormItem>

      <ElFormItem label="描述" prop="description">
        <ElInput
          v-model="form.description"
          type="textarea"
          :rows="3"
          placeholder="选填，牌组说明"
          maxlength="500"
        />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton @click="dialogVisible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" v-ripple @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchCreateDeck, fetchUpdateDeck } from '@/api/flashcard'
import { ElMessage } from 'element-plus'

defineOptions({ name: 'DeckDialog' })

const props = defineProps<{
  visible: boolean
  type: 'add' | 'edit'
  rowData?: Api.Flashcard.DeckItem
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
  description: ''
})

const rules = {
  name: [{ required: true, message: '请输入牌组名称', trigger: 'blur' }]
}

const handleOpened = () => {
  if (props.type === 'edit' && props.rowData) {
    form.name = props.rowData.name
    form.description = props.rowData.description || ''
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
      form.description = ''
    }
  }
)

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate()

  submitting.value = true
  try {
    const params = { name: form.name, description: form.description || undefined }
    if (props.type === 'add') {
      await fetchCreateDeck(params)
      ElMessage.success('牌组已创建')
    } else if (props.rowData) {
      await fetchUpdateDeck(props.rowData.id, params)
      ElMessage.success('牌组已更新')
    }
    dialogVisible.value = false
    emit('success')
  } catch (error) {
    console.error('保存牌组失败:', error)
  } finally {
    submitting.value = false
  }
}
</script>
