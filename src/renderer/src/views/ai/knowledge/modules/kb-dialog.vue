<template>
  <ElDialog
    v-model="visible"
    :title="type === 'add' ? t('knowledge.dialog.createTitle') : t('knowledge.dialog.editTitle')"
    width="420px"
    :close-on-click-modal="false"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="80px">
      <ElFormItem :label="t('knowledge.dialog.name')" prop="name">
        <ElInput
          v-model="form.name"
          :placeholder="t('knowledge.dialog.namePlaceholder')"
          maxlength="100"
        />
      </ElFormItem>
      <ElFormItem :label="t('knowledge.dialog.category')" prop="category">
        <ElSelect
          v-model="form.category"
          :placeholder="t('knowledge.dialog.categoryPlaceholder')"
          clearable
          style="width: 100%"
        >
          <ElOption
            v-for="item in categoryOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </ElSelect>
      </ElFormItem>
      <ElFormItem :label="t('knowledge.dialog.description')" prop="description">
        <ElInput
          v-model="form.description"
          type="textarea"
          :rows="3"
          :placeholder="t('knowledge.dialog.descriptionPlaceholder')"
          maxlength="500"
        />
      </ElFormItem>
      <ElFormItem label="分块大小">
        <ElInputNumber
          v-model="form.chunkSize"
          :min="100"
          :max="2048"
          :step="64"
          placeholder="默认 512"
          style="width: 100%"
        />
      </ElFormItem>
      <ElFormItem label="重叠字符">
        <ElInputNumber
          v-model="form.chunkOverlap"
          :min="0"
          :max="512"
          :step="16"
          placeholder="默认 64"
          style="width: 100%"
        />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">{{ t('common.cancel') }}</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">{{
        t('common.confirm')
      }}</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { fetchCreateKnowledge, fetchUpdateKnowledge } from '@/api/knowledge'
import { fetchGetDictDataByType } from '@/api/system-manage'
import { ElMessage } from 'element-plus'
import type { FormInstance } from 'element-plus'

const { t } = useI18n()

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
  set: (val) => emit('update:visible', val)
})

const formRef = ref<FormInstance>()
const submitting = ref(false)

const form = reactive({
  name: '',
  category: '',
  description: '',
  chunkSize: null as number | null,
  chunkOverlap: null as number | null
})

const rules = {
  name: [{ required: true, message: t('knowledge.dialog.namePlaceholder'), trigger: 'blur' }]
}

const categoryOptions = ref<{ label: string; value: string }[]>([])

const loadCategoryDict = async () => {
  try {
    const data = await fetchGetDictDataByType('knowledge_category')
    categoryOptions.value = data.map((item) => ({
      label: item.dictLabel,
      value: item.dictValue.trim()
    }))
  } catch (error) {
    console.error('加载分类字典失败:', error)
  }
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      loadCategoryDict()
      if (props.type === 'edit' && props.rowData) {
        form.name = props.rowData.name
        form.category = props.rowData.category || ''
        form.description = props.rowData.description
        form.chunkSize = props.rowData.chunkSize
        form.chunkOverlap = props.rowData.chunkOverlap
      } else {
        form.name = ''
        form.category = ''
        form.description = ''
        form.chunkSize = null
        form.chunkOverlap = null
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
      await fetchCreateKnowledge({
        name: form.name,
        category: form.category || undefined,
        description: form.description || undefined,
        chunkSize: form.chunkSize ?? undefined,
        chunkOverlap: form.chunkOverlap ?? undefined
      })
    } else {
      await fetchUpdateKnowledge(props.rowData!.id, {
        name: form.name,
        category: form.category || undefined,
        description: form.description || undefined,
        chunkSize: form.chunkSize ?? undefined,
        chunkOverlap: form.chunkOverlap ?? undefined
      })
    }
    ElMessage.success(
      props.type === 'add'
        ? t('knowledge.message.createSuccess')
        : t('knowledge.message.updateSuccess')
    )
    visible.value = false
    emit('success')
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}
</script>
