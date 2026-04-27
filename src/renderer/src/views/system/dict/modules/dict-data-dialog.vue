<template>
  <ElDialog
    v-model="visible"
    :title="dialogType === 'add' ? '新增字典数据' : '编辑字典数据'"
    width="780px"
    align-center
    :close-on-click-modal="false"
    @closed="handleClosed"
  >
    <ElForm ref="formRef" :model="form" :rules="rules" label-width="100px">
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="字典标签" prop="dictLabel">
            <ElInput v-model="form.dictLabel" placeholder="请输入字典标签" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="字典键值" prop="dictValue">
            <ElInput v-model="form.dictValue" placeholder="请输入字典键值" />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="排序">
            <ElInputNumber
              v-model="form.sortOrder"
              :min="0"
              controls-position="right"
              class="w-full"
            />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="状态">
            <ElSwitch
              v-model="form.status"
              :active-value="1"
              :inactive-value="0"
              active-text="启用"
              inactive-text="禁用"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>
      <ElFormItem label="备注">
        <ElInput v-model="form.remark" type="textarea" :rows="3" placeholder="请输入备注" />
      </ElFormItem>
    </ElForm>
    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchCreateDictData, fetchUpdateDictData } from '@/api/system-manage'
import type { FormInstance, FormRules } from 'element-plus'

type DictDataItem = Api.SystemManage.DictDataListItem

interface Props {
  modelValue: boolean
  type: 'add' | 'edit'
  rowData?: DictDataItem
  currentTypeId?: string
}

interface Emits {
  (e: 'update:modelValue', value: boolean): void
  (e: 'success'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const formRef = ref<FormInstance>()
const submitting = ref(false)

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value)
})

const dialogType = computed(() => props.type)

const form = reactive({
  id: '',
  dictTypeId: '',
  dictLabel: '',
  dictValue: '',
  sortOrder: 0,
  status: 1 as number,
  remark: ''
})

const rules = reactive<FormRules>({
  dictLabel: [{ required: true, message: '请输入字典标签', trigger: 'blur' }],
  dictValue: [{ required: true, message: '请输入字典键值', trigger: 'blur' }]
})

watch(
  () => props.modelValue,
  (newVal) => {
    if (newVal) initForm()
  }
)

const initForm = () => {
  if (props.type === 'edit' && props.rowData) {
    Object.assign(form, {
      id: props.rowData.id,
      dictTypeId: props.rowData.dictTypeId,
      dictLabel: props.rowData.dictLabel,
      dictValue: props.rowData.dictValue,
      sortOrder: props.rowData.sortOrder || 0,
      status: props.rowData.status ?? 1,
      remark: props.rowData.remark || ''
    })
  } else {
    Object.assign(form, {
      id: '',
      dictTypeId: props.currentTypeId || '',
      dictLabel: '',
      dictValue: '',
      sortOrder: 0,
      status: 1,
      remark: ''
    })
  }
  nextTick(() => {
    formRef.value?.clearValidate()
  })
}

const handleClosed = () => {
  formRef.value?.resetFields()
}

const handleSubmit = async () => {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
    submitting.value = true
    if (dialogType.value === 'add') {
      await fetchCreateDictData({
        dictTypeId: form.dictTypeId,
        dictLabel: form.dictLabel,
        dictValue: form.dictValue,
        sortOrder: form.sortOrder,
        status: form.status,
        remark: form.remark
      })
      ElMessage.success('新增成功')
    } else {
      await fetchUpdateDictData(form.id, {
        dictTypeId: form.dictTypeId,
        dictLabel: form.dictLabel,
        dictValue: form.dictValue,
        sortOrder: form.sortOrder,
        status: form.status,
        remark: form.remark
      })
      ElMessage.success('更新成功')
    }
    visible.value = false
    emit('success')
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}
</script>
