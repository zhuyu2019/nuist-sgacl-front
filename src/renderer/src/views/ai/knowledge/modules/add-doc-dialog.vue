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
          accept=".pdf"
          :auto-upload="false"
          :limit="1"
          :on-change="handleFileChange"
          :file-list="fileList"
        >
          <ElIcon class="upload-icon" :size="40"><UploadFilled /></ElIcon>
          <div class="text-sm mt-2">拖拽 PDF 文件到此处，或点击上传</div>
          <template #tip>
            <div class="text-xs text-g-400 mt-1">仅支持 PDF 格式</div>
          </template>
        </ElUpload>
        <div v-if="uploading" class="mt-3 text-center">
          <ElProgress :percentage="uploadProgress" :stroke-width="6" />
        </div>
      </ElTabPane>

      <ElTabPane label="从已有内容选取" name="select">
        <ElInput
          v-model="searchKeyword"
          placeholder="搜索论文标题、笔记标题..."
          clearable
          class="mb-3"
          @input="handleSearch"
        />

        <div class="mb-2 text-xs text-g-400">
          <label class="mr-3">
            <ElRadio v-model="selectSource" value="paper" size="small">论文</ElRadio>
          </label>
          <label>
            <ElRadio v-model="selectSource" value="note" size="small">笔记</ElRadio>
          </label>
        </div>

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
                <ElTag size="small" :type="item.type === 'paper' ? 'primary' : 'success'" class="shrink-0">
                  {{ item.type === 'paper' ? '论文' : '笔记' }}
                </ElTag>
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
  fetchAddFromPaper,
  fetchAddFromNote,
  fetchAvailablePapers,
  fetchAvailableNotes,
} from '@/api/knowledge'
import { ElMessage } from 'element-plus'
import type { UploadFile } from 'element-plus'

const props = defineProps<{
  visible: boolean
  knowledgeId: number
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'success'): void
}>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val),
})

const activeTab = ref('upload')
const submitting = ref(false)

// ====== Upload ======
const fileList = ref<UploadFile[]>([])
const uploadProgress = ref(0)
const uploading = ref(false)
let uploadFile: File | null = null

const handleFileChange = (file: UploadFile) => {
  fileList.value = [file]
  if (file.raw) {
    uploadFile = file.raw
  }
}

// ====== Select ======
const searchKeyword = ref('')
const selectSource = ref('paper')
const selectLoading = ref(false)
const availableList = ref<{ id: number; title: string; type: string }[]>([])
const selectedIds = ref<number[]>([])

const handleSearch = async () => {
  selectLoading.value = true
  try {
    if (selectSource.value === 'paper') {
      const res = await fetchAvailablePapers(searchKeyword.value)
      availableList.value = (res.records || []).map(r => ({ id: r.id, title: r.title, type: 'paper' }))
    } else {
      const res = await fetchAvailableNotes(searchKeyword.value)
      availableList.value = (res.records || []).map(r => ({ id: r.id, title: r.title, type: 'note' }))
    }
  } catch (error) {
    console.error('搜索失败:', error)
  } finally {
    selectLoading.value = false
  }
}

watch(selectSource, () => {
  availableList.value = []
  selectedIds.value = []
  searchKeyword.value = ''
  handleSearch()
})

watch(
  () => props.visible,
  (val) => {
    if (val) {
      selectSource.value = 'paper'
      handleSearch()
    }
  }
)

const handleClose = () => {
  fileList.value = []
  uploadFile = null
  uploadProgress.value = 0
  selectedIds.value = []
  searchKeyword.value = ''
  activeTab.value = 'upload'
}

const handleSubmit = async () => {
  if (activeTab.value === 'upload') {
    if (!uploadFile) {
      ElMessage.warning('请选择要上传的 PDF 文件')
      return
    }
    submitting.value = true
    try {
      await fetchUploadDocument(props.knowledgeId, uploadFile)
      ElMessage.success('上传成功，正在处理文档...')
      submitDone()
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
      if (selectSource.value === 'paper') {
        await fetchAddFromPaper(props.knowledgeId, selectedIds.value)
      } else {
        await fetchAddFromNote(props.knowledgeId, selectedIds.value)
      }
      ElMessage.success(`已添加 ${selectedIds.value.length} 个文档，正在处理...`)
      submitDone()
    } catch (error: any) {
      console.error('添加失败:', error)
    } finally {
      submitting.value = false
    }
  }
}

const submitDone = () => {
  submitting.value = false
  visible.value = false
  handleClose()
  emit('success')
}
</script>
