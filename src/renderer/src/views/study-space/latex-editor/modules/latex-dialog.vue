<template>
  <ElDialog
    v-model="dialogVisible"
    :title="dialogType === 'add' ? '创建文稿' : '编辑文稿'"
    width="680px"
    align-center
    :close-on-click-modal="false"
  >
    <ElForm ref="formRef" :model="formData" :rules="rules" label-width="100px">
      <!-- 文稿名称 -->
      <ElFormItem label="文稿名称" prop="name">
        <ElInput v-model="formData.name" placeholder="请输入文稿名称" />
      </ElFormItem>

      <!-- 文稿描述 -->
      <ElFormItem label="描述" prop="description">
        <ElInput
          v-model="formData.description"
          type="textarea"
          :rows="4"
          placeholder="请输入文稿描述（可选）"
        />
      </ElFormItem>

      <!-- 模板选择 -->
      <ElFormItem v-if="dialogType === 'add'" label="模板" prop="templateName">
        <ElSelect
          v-model="formData.templateName"
          placeholder="请选择模板"
          clearable
          :loading="templateLoading"
          @visible-change="handleTemplateSelectVisibleChange"
        >
          <ElOption
            v-for="tpl in templateOptions"
            :key="tpl.name"
            :label="tpl.title"
            :value="tpl.name"
          >
            <span>{{ tpl.title }}</span>
            <span class="text-gray-400 text-xs ml-2">{{ tpl.description }}</span>
          </ElOption>
        </ElSelect>
      </ElFormItem>
    </ElForm>
    <template #footer>
      <div class="dialog-footer">
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import {
  fetchCreateLatexProject,
  fetchGetLatexTemplateList,
  fetchUpdateLatexProject
} from '@/api/latex-manage'
import type { FormInstance, FormRules } from 'element-plus'

interface Props {
  visible: boolean
  type: string
  projectData?: Partial<Api.LatexManage.LatexProjectItem>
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
const templateLoading = ref(false)
const templateOptions = ref<Api.LatexManage.LatexTemplateItem[]>([])

const formData = reactive({
  name: '',
  description: '',
  templateName: ''
})

const rules: FormRules = {
  name: [
    { required: true, message: '请输入文稿名称', trigger: 'blur' },
    { min: 1, max: 200, message: '长度在 1 到 200 个字符', trigger: 'blur' }
  ]
}

const initFormData = () => {
  const isEdit = dialogType.value === 'edit' && props.projectData
  const row = props.projectData

  Object.assign(formData, {
    name: isEdit && row ? row.name || '' : '',
    description: isEdit && row ? row.description || '' : '',
    templateName: isEdit && row ? row.templateName || '' : ''
  })
}

const loadTemplateOptions = async () => {
  if (templateLoading.value || templateOptions.value.length > 0) return
  templateLoading.value = true
  try {
    templateOptions.value = await fetchGetLatexTemplateList()
  } catch (error) {
    console.error('获取模板列表失败:', error)
    templateOptions.value = []
  } finally {
    templateLoading.value = false
  }
}

const handleTemplateSelectVisibleChange = (visible: boolean) => {
  if (visible) {
    loadTemplateOptions()
  }
}

watch(
  () => [props.visible, props.type, props.projectData],
  async ([visible]) => {
    if (visible) {
      initFormData()
      if (dialogType.value === 'add') {
        loadTemplateOptions()
      }
      await nextTick()
      formRef.value?.clearValidate()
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
      const params: Api.LatexManage.LatexProjectCreate = {
        name: formData.name,
        description: formData.description || undefined,
        templateName: formData.templateName || undefined
      }
      await fetchCreateLatexProject(params)
      ElMessage.success('创建成功')
    } else {
      const projectId = props.projectData?.id
      if (!projectId) {
        ElMessage.error('文稿ID不存在')
        return
      }
      const params: Api.LatexManage.LatexProjectUpdate = {
        name: formData.name,
        description: formData.description || null
      }
      await fetchUpdateLatexProject(projectId, params)
      ElMessage.success('更新成功')
    }

    dialogVisible.value = false
    emit('submit')
  } catch (error) {
    console.error(`${dialogType.value === 'add' ? '创建' : '更新'}文稿失败:`, error)
  } finally {
    submitting.value = false
  }
}
</script>
