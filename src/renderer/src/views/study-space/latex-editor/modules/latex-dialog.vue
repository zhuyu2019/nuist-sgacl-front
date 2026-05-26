<template>
  <ElDialog
    v-model="dialogVisible"
    :title="dialogType === 'add' ? '创建文稿' : '编辑文稿'"
    width="680px"
    align-center
    :close-on-click-modal="false"
  >
    <ElForm ref="formRef" :model="formData" :rules="rules" label-width="100px">
      <!-- 项目名称 -->
      <ElFormItem label="项目名称" prop="name">
        <ElInput v-model="formData.name" placeholder="请输入项目名称" />
      </ElFormItem>

      <!-- 项目描述 -->
      <ElFormItem label="描述" prop="description">
        <ElInput
          v-model="formData.description"
          type="textarea"
          :rows="4"
          placeholder="请输入项目描述（可选）"
        />
      </ElFormItem>

      <!-- 模板选择 -->
      <ElFormItem label="模板" prop="templateName">
        <ElSelect v-model="formData.templateName" placeholder="请选择模板" clearable>
          <ElOption
            v-for="tpl in templateOptions"
            :key="tpl.value"
            :label="tpl.label"
            :value="tpl.value"
          >
            <span>{{ tpl.label }}</span>
            <span class="text-gray-400 text-xs ml-2">{{ tpl.description }}</span>
          </ElOption>
        </ElSelect>
      </ElFormItem>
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
import { fetchCreateLatexProject } from '@/api/latex-manage'
import type { FormInstance, FormRules } from 'element-plus'

interface Props {
  visible: boolean
  type: string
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

const TEMPLATE_OPTIONS = [
  { label: '空白项目', value: 'blank', description: '从零开始' },
  { label: '学术论文', value: 'academic-paper', description: '学术论文模板' },
  { label: '简历', value: 'resume', description: '个人简历模板' },
  { label: '报告', value: 'report', description: '通用报告模板' }
]

const templateOptions = TEMPLATE_OPTIONS

const formRef = ref<FormInstance>()
const submitting = ref(false)

const formData = reactive({
  name: '',
  description: '',
  templateName: ''
})

const rules: FormRules = {
  name: [
    { required: true, message: '请输入项目名称', trigger: 'blur' },
    { min: 1, max: 200, message: '长度在 1 到 200 个字符', trigger: 'blur' }
  ]
}

const initFormData = () => {
  Object.assign(formData, {
    name: '',
    description: '',
    templateName: ''
  })
}

watch(
  () => props.visible,
  async (visible) => {
    if (visible) {
      initFormData()
      await nextTick()
      formRef.value?.clearValidate()
    }
  }
)

const handleSubmit = async () => {
  if (!formRef.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const params: Api.LatexManage.LatexProjectCreate = {
      name: formData.name,
      description: formData.description || undefined,
      templateName: formData.templateName || undefined
    }
    await fetchCreateLatexProject(params)
    ElMessage.success('创建成功')
    dialogVisible.value = false
    emit('submit')
  } catch (error) {
    console.error('创建项目失败:', error)
  } finally {
    submitting.value = false
  }
}
</script>
