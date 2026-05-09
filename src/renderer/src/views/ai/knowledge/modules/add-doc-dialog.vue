<template>
  <ElDialog
    v-model="visible"
    title="添加文档"
    width="580px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <ElTabs v-model="activeTab">
      <ElTabPane label="上传文件" name="upload">
        <ElUpload
          ref="uploadRef"
          drag
          accept=".pdf,.md,.markdown"
          :auto-upload="false"
          :limit="1"
          :on-change="handleFileChange"
          :file-list="fileList"
        >
          <ElIcon class="upload-icon" :size="40"><UploadFilled /></ElIcon>
          <div class="text-sm mt-2">拖拽文件到此处，或点击上传</div>
          <template #tip>
            <div class="text-xs text-g-400 mt-1">支持 PDF、Markdown 格式</div>
          </template>
        </ElUpload>
      </ElTabPane>

      <ElTabPane label="从已有内容选取" name="select">
        <ElInput
          v-model="searchKeyword"
          placeholder="搜索笔记标题..."
          clearable
          class="mb-3"
          @input="handleSearch"
        />

        <ElScrollbar max-height="320px">
          <div v-if="selectLoading" class="text-center py-4">
            <ElIcon class="is-loading"><Loading /></ElIcon>
          </div>
          <div v-else-if="availableList.length === 0" class="text-center py-4 text-g-400 text-sm">
            暂无结果
          </div>
          <div v-else>
            <ElCheckboxGroup v-model="selectedIds" class="flex flex-col gap-1">
              <div
                v-for="item in availableList"
                :key="item.id"
                class="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-gray-50"
              >
                <ElCheckbox :value="item.id" />
                <ElTag size="small" type="success" class="shrink-0">笔记</ElTag>
                <span class="truncate text-sm">{{ item.title }}</span>
              </div>
            </ElCheckboxGroup>
          </div>
        </ElScrollbar>
      </ElTabPane>
    </ElTabs>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" :loading="submitting" @click="handleSubmit">
        {{ submitting ? '处理中...' : '确认添加' }}
      </ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { UploadFilled, Loading } from '@element-plus/icons-vue'
import {
  fetchUploadDocument,
  fetchAddFromNote,
  fetchAvailableNotes,
} from '@/api/knowledge'
import { ElMessage } from 'element-plus'
import type { UploadFile } from 'element-plus'

const props = defineProps<{
  visible: boolean
  knowledgeId: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'success', payload?: { taskIds: string[] }): void
}>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val),
})

const activeTab = ref('upload')
const submitting = ref(false)

const fileList = ref<UploadFile[]>([])
let uploadFile: File | null = null

const handleFileChange = (file: UploadFile) => {
  fileList.value = [file]
  if (file.raw) {
    uploadFile = file.raw
  }
}

const searchKeyword = ref('')
const selectLoading = ref(false)
const availableList = ref<{ id: string; title: string }[]>([])
const selectedIds = ref<string[]>([])

let searchTimer: ReturnType<typeof setTimeout> | null = null

const _doSearch = async () => {
  selectLoading.value = true
  try {
    const res = await fetchAvailableNotes(searchKeyword.value)
    availableList.value = (res.records || []).map(r => ({ id: r.id, title: r.title }))
  } catch (error) {
    console.error('搜索失败:', error)
  } finally {
    selectLoading.value = false
  }
}

const handleSearch = () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(_doSearch, 1000)
}

watch(
  () => props.visible,
  (val) => {
    if (val) _doSearch()
  }
)

const handleClose = () => {
  if (searchTimer) clearTimeout(searchTimer)
  fileList.value = []
  uploadFile = null
  selectedIds.value = []
  searchKeyword.value = ''
  activeTab.value = 'upload'
}

const handleSubmit = async () => {
  if (activeTab.value === 'upload') {
    if (!uploadFile) {
      ElMessage.warning('请选择要上传的文件')
      return
    }
    submitting.value = true
    try {
      const result = await fetchUploadDocument(props.knowledgeId, uploadFile)
      emit('success', { taskIds: result.taskId ? [result.taskId] : [] })
      visible.value = false
    } catch (error: any) {
      console.error('上传失败:', error)
    } finally {
      submitting.value = false
    }
  } else {
    if (selectedIds.value.length === 0) {
      ElMessage.warning('请选择至少一个文档')
      return
    }
    submitting.value = true
    try {
      const result = await fetchAddFromNote(props.knowledgeId, selectedIds.value)
      ElMessage.success(`已添加 ${selectedIds.value.length} 个文档`)
      emit('success', { taskIds: result.task_ids || [] })
      visible.value = false
    } catch (error: any) {
      console.error('添加失败:', error)
    } finally {
      submitting.value = false
    }
  }
}
</script>