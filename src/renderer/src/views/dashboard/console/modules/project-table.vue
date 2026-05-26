<template>
  <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
    <NuistTableHeader :loading="loading" layout="refresh" @refresh="loadList">
      <template #left>
        <ElSpace wrap>
          <ElButton @click="openAddDialog" v-ripple>新增项目</ElButton>
        </ElSpace>
      </template>
    </NuistTableHeader>

    <NuistTable
      row-key="id"
      :loading="loading"
      :columns="columns"
      :data="list"
      :stripe="false"
      @row-click="handleRowClick"
    />

    <ElDialog v-model="dialogVisible" :title="isEditing ? '编辑项目' : '新增项目'" width="500px" :close-on-click-modal="false">
      <ElForm :model="form" label-width="80px" :rules="formRules" ref="formRef">
        <ElFormItem label="项目名称" prop="name">
          <ElInput v-model="form.name" placeholder="请输入项目名称" />
        </ElFormItem>
        <ElFormItem label="项目描述" prop="description">
          <ElInput v-model="form.description" type="textarea" :rows="3" placeholder="请输入项目描述" />
        </ElFormItem>
        <ElFormItem label="项目目录" prop="directoryPath">
          <div class="flex gap-2 w-full">
            <ElInput v-model="form.directoryPath" placeholder="选择项目目录" readonly />
            <ElButton @click="selectDir" native-type="button">选择目录</ElButton>
          </div>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="handleSave" :loading="saving">保存</ElButton>
      </template>
    </ElDialog>
  </ElCard>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch, h } from 'vue'
import { useTableColumns } from '@/hooks/core/useTableColumns'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import { fetchGetProjectList, fetchCreateProject, fetchUpdateProject, fetchDeleteProject } from '@/api/project-manage'
import { ElMessage, ElMessageBox, ElButton, ElSpace, ElInput, ElForm, ElFormItem, ElDialog } from 'element-plus'

defineOptions({ name: 'ProjectTable' })

interface Props {
  keyword?: string
}

interface Emits {
  (e: 'select', row: Api.ProjectManage.ProjectItem): void
}

const props = withDefaults(defineProps<Props>(), { keyword: '' })
const emit = defineEmits<Emits>()

type ProjectItem = Api.ProjectManage.ProjectItem

const loading = ref(false)
const saving = ref(false)
const list = ref<ProjectItem[]>([])
const dialogVisible = ref(false)
const isEditing = ref(false)
const editingId = ref('')
const formRef = ref()
const form = reactive({
  name: '',
  description: '',
  directoryPath: ''
})

const formRules = {
  name: [{ required: true, message: '请输入项目名称', trigger: 'blur' }]
}

const { columns } = useTableColumns(() => [
  {
    prop: 'name',
    label: '项目名称',
    minWidth: 120,
    align: 'center'
  },
  {
    prop: 'description',
    label: '描述',
    minWidth: 120,
    align: 'center'
  },
  {
    prop: 'directoryPath',
    label: '目录',
    minWidth: 150,
    align: 'center'
  },
  {
    prop: 'operation',
    label: '操作',
    width: 120,
    align: 'center',
    fixed: 'right',
    formatter: (row: ProjectItem) => {
      return h('div', { class: 'flex justify-center gap-1' }, [
        h(NuistButtonTable, {
          type: 'edit',
          onClick: () => openEditDialog(row)
        }),
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDelete(row)
        })
      ])
    }
  }
])

async function loadList() {
  loading.value = true
  try {
    const res = await fetchGetProjectList({ keyword: props.keyword || undefined, page: 1, pageSize: 50 })
    list.value = res.records || []
  } catch {
    // ignore
  } finally {
    loading.value = false
  }
}

watch(() => props.keyword, () => { loadList() })

function openAddDialog() {
  isEditing.value = false
  editingId.value = ''
  form.name = ''
  form.description = ''
  form.directoryPath = ''
  dialogVisible.value = true
}

function openEditDialog(row: ProjectItem) {
  isEditing.value = true
  editingId.value = row.id
  form.name = row.name
  form.description = row.description
  form.directoryPath = row.directoryPath
  dialogVisible.value = true
}

async function selectDir() {
  try {
    const dir = await window.api?.selectDownloadPath()
    if (dir) {
      form.directoryPath = dir
    }
  } catch {
    ElMessage.error('选择目录失败')
  }
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  saving.value = true
  try {
    if (isEditing.value) {
      await fetchUpdateProject(editingId.value, {
        name: form.name,
        description: form.description,
        directoryPath: form.directoryPath
      })
      ElMessage.success('更新成功')
    } else {
      await fetchCreateProject({
        name: form.name,
        description: form.description,
        directoryPath: form.directoryPath
      })
      ElMessage.success('创建成功')
    }
    dialogVisible.value = false
    await loadList()
  } catch {
    // ignore
  } finally {
    saving.value = false
  }
}

async function handleDelete(row: ProjectItem) {
  try {
    await ElMessageBox.confirm(`确定删除项目"${row.name}"？`, '提示', { type: 'warning' })
    await fetchDeleteProject(row.id)
    ElMessage.success('删除成功')
    await loadList()
  } catch {
    // ignore
  }
}

function handleRowClick(row: ProjectItem) {
  emit('select', row)
}

onMounted(loadList)
</script>

<style scoped lang="scss">
:deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  height: 100%;
}
</style>
