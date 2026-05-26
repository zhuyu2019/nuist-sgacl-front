<template>
  <ElDialog
    v-model="dialogVisible"
    :title="dialogType === 'add' ? '新增项目' : '编辑项目'"
    width="620px"
    align-center
    :close-on-click-modal="false"
  >
    <ElForm ref="formRef" :model="formData" :rules="rules" label-width="92px">
      <ElFormItem label="项目名称" prop="name">
        <ElInput v-model="formData.name" placeholder="请输入项目名称" />
      </ElFormItem>

      <ElFormItem label="项目描述" prop="description">
        <ElInput
          v-model="formData.description"
          type="textarea"
          :rows="4"
          placeholder="请输入项目描述"
        />
      </ElFormItem>

      <ElFormItem label="项目目录" prop="directoryPath">
        <div class="directory-row">
          <ElInput v-model="formData.directoryPath" placeholder="请选择项目目录" readonly />
          <ElButton @click="selectDirectory">选择目录</ElButton>
        </div>
      </ElFormItem>
    </ElForm>

    <template #footer>
      <div class="dialog-footer">
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="handleSubmit">保存</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { fetchCreateProject, fetchUpdateProject } from '@/api/project-manage'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

interface ProjectItem {
  id: string
  name: string
  description?: string
  directoryPath?: string
}

interface Props {
  visible: boolean
  type: 'add' | 'edit'
  projectData?: Partial<ProjectItem>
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
  description: '',
  directoryPath: ''
})

const rules: FormRules = {
  name: [{ required: true, message: '请输入项目名称', trigger: 'blur' }]
}

function initFormData(): void {
  const row = props.projectData || {}
  Object.assign(formData, {
    name: row.name || '',
    description: row.description || '',
    directoryPath: row.directoryPath || ''
  })
}

async function selectDirectory(): Promise<void> {
  const directory = await window.api?.selectDownloadPath()
  if (directory) {
    formData.directoryPath = directory
  }
}

async function handleSubmit(): Promise<void> {
  if (!formRef.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const params = {
      name: formData.name,
      description: formData.description || undefined,
      directoryPath: formData.directoryPath || undefined
    }

    if (dialogType.value === 'edit' && props.projectData?.id) {
      await fetchUpdateProject(props.projectData.id, params)
      ElMessage.success('更新成功')
    } else {
      await fetchCreateProject(params)
      ElMessage.success('创建成功')
    }

    dialogVisible.value = false
    emit('submit')
  } finally {
    submitting.value = false
  }
}

watch(
  () => [props.visible, props.projectData, props.type],
  async ([visible]) => {
    if (visible) {
      initFormData()
      await nextTick()
      formRef.value?.clearValidate()
    }
  }
)
</script>

<style scoped>
.directory-row {
  display: flex;
  width: 100%;
  gap: 8px;
}
</style>
