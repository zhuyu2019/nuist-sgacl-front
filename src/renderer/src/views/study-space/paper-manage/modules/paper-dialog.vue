<template>
  <ElDialog
    v-model="dialogVisible"
    :title="dialogType === 'add' ? '新增论文' : '编辑论文'"
    width="780px"
    align-center
    :close-on-click-modal="false"
    :before-close="handleBeforeClose"
  >
    <ElForm ref="formRef" :model="formData" :rules="rules" label-width="90px">
      <!-- PDF 上传 -->
      <ElFormItem label="PDF文件" prop="pdfUrl">
        <ElUpload
          action="#"
          :auto-upload="false"
          :limit="1"
          accept=".pdf"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          :file-list="fileList"
          style="width: 100%"
        >
          <ElButton type="primary">选择PDF</ElButton>
          <template #tip>
            <div class="el-upload__tip">仅支持 PDF 格式，大小不超过 50MB</div>
          </template>
        </ElUpload>
      </ElFormItem>

      <!-- 论文标题 -->
      <ElFormItem label="论文标题" prop="title">
        <div class="flex w-full gap-2">
          <ElInput v-model="formData.title" :placeholder="titlePlaceholder" class="min-w-0 flex-1" />
          <ElButton type="primary" :loading="parsing" class="shrink-0" @click="handleParse">
            解析论文
          </ElButton>
        </div>
      </ElFormItem>

      <!-- 作者 + DOI -->
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="作者">
            <ElInput v-model="formData.authors" placeholder="请输入作者" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="DOI">
            <ElInput v-model="formData.doi" placeholder="请输入DOI" />
          </ElFormItem>
        </ElCol>
      </ElRow>

      <!-- 期刊 + 发表年份 -->
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="期刊">
            <ElInput v-model="formData.journal" placeholder="请输入期刊" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="发表年份">
            <ElInputNumber
              v-model="formData.publishYear"
              :min="1900"
              :max="2100"
              placeholder="年份"
              class="w-full"
            />
          </ElFormItem>
        </ElCol>
      </ElRow>

      <!-- 关键词 -->
      <ElFormItem label="关键词">
        <ElInput v-model="formData.keywords" placeholder="请输入关键词，多个用逗号分隔" />
      </ElFormItem>

      <!-- 卷号 + 期号 + 页码 -->
      <ElRow :gutter="20">
        <ElCol :span="8">
          <ElFormItem label="卷号">
            <ElInput v-model="formData.volume" placeholder="卷号" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="期号">
            <ElInput v-model="formData.issue" placeholder="期号" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="8">
          <ElFormItem label="页码">
            <ElInput v-model="formData.pages" placeholder="如 1-10" />
          </ElFormItem>
        </ElCol>
      </ElRow>

      <!-- 出版社 + 原文链接 -->
      <ElRow :gutter="20">
        <ElCol :span="12">
          <ElFormItem label="出版社">
            <ElInput v-model="formData.publisher" placeholder="请输入出版社" />
          </ElFormItem>
        </ElCol>
        <ElCol :span="12">
          <ElFormItem label="原文链接">
            <ElInput v-model="formData.url" placeholder="请输入原文链接" />
          </ElFormItem>
        </ElCol>
      </ElRow>

      <!-- 摘要 -->
      <ElFormItem label="摘要">
        <ElInput v-model="formData.abstract" type="textarea" :rows="4" placeholder="请输入摘要" />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <div class="dialog-footer">
        <ElButton @click="handleCancel">取消</ElButton>
        <ElButton type="primary" :loading="submitting" @click="handleSubmit">确定</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import {
  uploadPaperPdf,
  deletePaperPdf,
  fetchParsePaper,
  fetchCreatePaper,
  fetchUpdatePaper
} from '@/api/paper-manage'
import type { FormInstance, FormRules, UploadFile } from 'element-plus'

interface Props {
  visible: boolean
  type: string
  paperData?: Partial<Api.PaperManage.PaperListItem>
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
const parsing = ref(false)
const isSubmitted = ref(false)
const uploadedPaperId = ref('')
const fileList = ref<UploadFile[]>([])

const formData = reactive({
  title: '',
  authors: '',
  journal: '',
  doi: '',
  publishYear: undefined as number | undefined,
  pdfUrl: '',
  pdfName: '',
  keywords: '',
  volume: '',
  issue: '',
  pages: '',
  publisher: '',
  url: '',
  abstract: ''
})

const titlePlaceholder = computed(() => {
  return formData.pdfUrl ? 'PDF未解析出标题，请手动输入' : '请输入论文标题'
})

const rules: FormRules = {
  title: [{ required: true, message: '请输入论文标题', trigger: 'blur' }],
  pdfUrl: [{ required: true, message: '请上传PDF文件', trigger: 'change' }]
}

const initFormData = () => {
  const isEdit = dialogType.value === 'edit' && props.paperData
  const row = props.paperData

  Object.assign(formData, {
    title: isEdit && row ? row.title || '' : '',
    authors: isEdit && row ? row.authors || '' : '',
    journal: isEdit && row ? row.journal || '' : '',
    doi: isEdit && row ? row.doi || '' : '',
    publishYear: isEdit && row ? row.publishYear : undefined,
    pdfUrl: isEdit && row ? row.pdfUrl || '' : '',
    pdfName: isEdit && row ? row.pdfName || '' : '',
    keywords: isEdit && row ? row.keywords || '' : '',
    volume: isEdit && row ? row.volume || '' : '',
    issue: isEdit && row ? row.issue || '' : '',
    pages: isEdit && row ? row.pages || '' : '',
    publisher: isEdit && row ? row.publisher || '' : '',
    url: isEdit && row ? row.url || '' : '',
    abstract: isEdit && row ? row.abstract || '' : ''
  })

  fileList.value = []
  uploadedPaperId.value = ''
  isSubmitted.value = false

  if (formData.pdfUrl) {
    fileList.value = [
      {
        name: formData.pdfName || 'paper.pdf',
        url: formData.pdfUrl,
        uid: Date.now(),
        status: 'success'
      } as UploadFile
    ]
  }
}

watch(
  () => [props.visible, props.type, props.paperData],
  async ([visible]) => {
    if (visible) {
      initFormData()
      nextTick(() => {
        formRef.value?.clearValidate()
      })
    }
  },
  { immediate: true }
)

const handleFileChange = async (uploadFile: UploadFile) => {
  const rawFile = uploadFile.raw
  if (!rawFile) return

  if (rawFile.type !== 'application/pdf') {
    ElMessage.error('仅支持 PDF 格式文件')
    fileList.value = []
    return
  }

  try {
    const res = await uploadPaperPdf(rawFile)
    formData.pdfUrl = res.pdfUrl
    formData.pdfName = res.pdfName
    uploadedPaperId.value = res.paperId

    if (res.title && !formData.title) {
      formData.title = res.title
    }

    ElMessage.success('PDF上传成功')
  } catch (error) {
    console.error('PDF上传失败:', error)
    fileList.value = []
  }
}

const handleFileRemove = () => {
  if (uploadedPaperId.value) {
    deletePaperPdf(uploadedPaperId.value).catch(() => {})
    uploadedPaperId.value = ''
  }
  formData.pdfUrl = ''
  formData.pdfName = ''
  fileList.value = []
}

const handleParse = async () => {
  if (!formData.title && !formData.doi) {
    ElMessage.warning('请先输入论文标题或DOI')
    return
  }

  parsing.value = true
  try {
    const res = await fetchParsePaper({
      title: formData.title || undefined,
      doi: formData.doi || undefined
    })

    if (res.title) formData.title = res.title
    if (res.authors) formData.authors = res.authors
    if (res.journal) formData.journal = res.journal
    if (res.doi) formData.doi = res.doi
    if (res.publishYear) formData.publishYear = res.publishYear
    if (res.keywords) formData.keywords = res.keywords
    if (res.volume) formData.volume = res.volume
    if (res.issue) formData.issue = res.issue
    if (res.pages) formData.pages = res.pages
    if (res.publisher) formData.publisher = res.publisher

    ElMessage.success('解析成功')
  } catch (error) {
    console.error('解析失败:', error)
  } finally {
    parsing.value = false
  }
}

const handleSubmit = async () => {
  if (!formRef.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const params = {
      title: formData.title,
      authors: formData.authors,
      journal: formData.journal,
      doi: formData.doi,
      publishYear: formData.publishYear,
      pdfUrl: formData.pdfUrl,
      pdfName: formData.pdfName,
      keywords: formData.keywords,
      volume: formData.volume || undefined,
      issue: formData.issue || undefined,
      pages: formData.pages || undefined,
      publisher: formData.publisher || undefined,
      url: formData.url || undefined,
      abstract: formData.abstract || undefined
    }

    let paperId: string | undefined

    if (dialogType.value === 'add') {
      const res = await fetchCreatePaper(params)
      paperId = (res as { id?: string } | undefined)?.id || props.paperData?.id
      ElMessage.success('新增成功')
    } else {
      paperId = props.paperData?.id
      if (!paperId) {
        ElMessage.error('论文ID不存在')
        return
      }
      await fetchUpdatePaper(paperId, params)
      ElMessage.success('更新成功')
    }

    isSubmitted.value = true
    dialogVisible.value = false
    emit('submit')
  } catch (error) {
    console.error('提交失败:', error)
  } finally {
    submitting.value = false
  }
}

const handleBeforeClose = (done: () => void) => {
  if (!isSubmitted.value && uploadedPaperId.value) {
    deletePaperPdf(uploadedPaperId.value).catch(() => {})
  }
  done()
}

const handleCancel = () => {
  if (!isSubmitted.value && uploadedPaperId.value) {
    deletePaperPdf(uploadedPaperId.value).catch(() => {})
  }
  dialogVisible.value = false
}
</script>
