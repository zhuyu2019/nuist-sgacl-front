<template>
  <ElDialog
    v-model="dialogVisible"
    :title="type === 'add' ? '新增卡片' : '编辑卡片'"
    width="600px"
    @opened="handleOpened"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="60px" class="card-dialog-textarea">
      <ElFormItem label="正面" prop="front">
        <ElInput
          v-model="form.front"
          type="textarea"
          :rows="3"
          placeholder="问题/提示内容"
        />
      </ElFormItem>

      <ElFormItem label="背面" prop="back">
        <ElInput
          v-model="form.back"
          type="textarea"
          :rows="4"
          placeholder="答案/解释内容"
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
import { fetchCreateCard, fetchUpdateCard } from '@/api/flashcard'
import { ElMessage } from 'element-plus'

defineOptions({ name: 'CardDialog' })

const props = defineProps<{
  visible: boolean
  type: 'add' | 'edit'
  deckId: string
  rowData?: Api.Flashcard.CardItem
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
  front: '',
  back: ''
})

const rules = {
  front: [{ required: true, message: '请输入正面内容', trigger: 'blur' }],
  back: [{ required: true, message: '请输入背面内容', trigger: 'blur' }]
}

const handleOpened = () => {
  if (props.type === 'edit' && props.rowData) {
    form.front = props.rowData.front
    form.back = props.rowData.back
  }
  nextTick(() => {
    formRef.value?.clearValidate()
  })
}

watch(
  () => props.visible,
  (val) => {
    if (!val) {
      form.front = ''
      form.back = ''
    }
  }
)

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate()

  submitting.value = true
  try {
    if (props.type === 'add') {
      await fetchCreateCard({ deckId: props.deckId, front: form.front, back: form.back })
      ElMessage.success('卡片已创建')
    } else if (props.rowData) {
      await fetchUpdateCard(props.rowData.id, { front: form.front, back: form.back })
      ElMessage.success('卡片已更新')
    }
    dialogVisible.value = false
    emit('success')
  } catch (error) {
    console.error('保存卡片失败:', error)
  } finally {
    submitting.value = false
  }
}
</script>

<style>
.card-dialog-textarea .el-textarea .el-textarea__inner {
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.card-dialog-textarea .el-textarea .el-textarea__inner::-webkit-scrollbar {
  display: none !important;
  width: 0 !important;
  background: transparent !important;
}
</style>
