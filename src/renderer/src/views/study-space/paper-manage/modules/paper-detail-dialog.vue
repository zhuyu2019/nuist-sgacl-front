<template>
  <ElDialog
    v-model="dialogVisible"
    title="论文详情"
    width="75%"
    top="5vh"
    append-to-body
    destroy-on-close
  >
    <div v-loading="loading" class="detail-layout">
      <div v-if="paper?.pdfUrl" class="detail-left">
        <SimplePdfViewer :src="paper.pdfUrl" />
      </div>
      <div class="detail-right">
        <ElScrollbar>
          <ElDescriptions :column="1" border label-width="90px">
            <ElDescriptionsItem label="标题">
              <span class="title-text">{{ paper?.title }}</span>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="作者">{{ paper?.authors || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="期刊">{{ paper?.journal || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="DOI">{{ paper?.doi || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="发表年份">{{
              paper?.publishYear || '-'
            }}</ElDescriptionsItem>
            <ElDescriptionsItem label="卷号">{{ paper?.volume || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="期号">{{ paper?.issue || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="页码">{{ paper?.pages || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="出版社">{{ paper?.publisher || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="原文链接">
              <ElLink v-if="paper?.url" :href="paper.url" target="_blank" type="primary">{{
                paper.url
              }}</ElLink>
              <span v-else>-</span>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="关键词">{{ paper?.keywords || '-' }}</ElDescriptionsItem>
            <ElDescriptionsItem label="标签">
              <ElTag
                v-for="(t, idx) in paper?.tags || []"
                :key="t.name"
                size="small"
                :type="tagTypes[idx % tagTypes.length]"
                style="margin-right: 4px"
                >{{ t.name }}</ElTag
              >
              <span v-if="!paper?.tags?.length">-</span>
            </ElDescriptionsItem>
            <ElDescriptionsItem label="摘要">
              <div class="abstract-text">{{ paper?.abstract || '-' }}</div>
            </ElDescriptionsItem>
          </ElDescriptions>

          <ElDivider />

          <div class="citation-section">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px">
              <span style="font-weight: 600; white-space: nowrap">引用格式：</span>
              <ElSelect v-model="citationFormat" size="small" style="width: 120px">
                <ElOption value="gb7714" label="GB/T 7714" />
                <ElOption value="apa" label="APA 7th" />
                <ElOption value="mla" label="MLA 9th" />
                <ElOption value="chicago" label="Chicago 17th" />
                <ElOption value="bibtex" label="BibTeX" />
              </ElSelect>
              <div style="flex: 1" />
              <ElButton size="small" @click="copyCitation">复制</ElButton>
              <ElButton size="small" type="primary" @click="downloadBib">下载 .bib</ElButton>
            </div>
            <ElInput
              v-model="citationText"
              type="textarea"
              :rows="6"
              readonly
              style="font-family: var(--el-font-family-mono, monospace); font-size: 13px"
            />
          </div>
        </ElScrollbar>
      </div>
    </div>
  </ElDialog>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { fetchGetPaperDetail, fetchCitation, fetchExportBib } from '@/api/paper-manage'
import SimplePdfViewer from '@/components/core/media/simple-pdf-viewer/index.vue'

interface Props {
  visible: boolean
  paperId: string
}

interface Emits {
  (e: 'update:visible', value: boolean): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const loading = ref(false)
const paper = ref<Api.PaperManage.PaperListItem | null>(null)
const citationFormat = ref('gb7714')
const citationText = ref('')

const tagTypes = ['primary', 'success', 'warning', 'info', 'danger'] as const

watch(dialogVisible, (val) => {
  if (val) {
    citationFormat.value = 'gb7714'
    citationText.value = ''
    loadPaper()
  }
})

watch(citationFormat, () => {
  if (paper.value) loadCitation()
})

const loadPaper = async () => {
  loading.value = true
  try {
    paper.value = await fetchGetPaperDetail(props.paperId)
    loadCitation()
  } catch {
    ElMessage.error('加载论文详情失败')
  } finally {
    loading.value = false
  }
}

const loadCitation = async () => {
  try {
    const res = await fetchCitation(props.paperId, citationFormat.value)
    citationText.value = res.text
  } catch {
    citationText.value = '加载失败'
  }
}

const copyCitation = async () => {
  try {
    await navigator.clipboard.writeText(citationText.value)
    ElMessage.success('已复制到剪贴板')
  } catch {
    ElMessage.error('复制失败')
  }
}

const downloadBib = async () => {
  try {
    const res = await fetchExportBib(props.paperId)
    const baseUrl = import.meta.env.VITE_API_PROXY_URL || window.location.origin
    window.api?.openDownloadWindow(`${baseUrl}${res.url}`, res.name)
  } catch {
    ElMessage.error('下载失败')
  }
}
</script>

<style scoped lang="scss">
.detail-layout {
  display: flex;
  gap: 16px;
  height: 80vh;
}

.detail-left {
  flex: 3;
  min-width: 0;
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
  overflow: hidden;
}

.detail-right {
  flex: 2;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  :deep(.el-scrollbar__view) {
    padding-right: 15px;
  }
}

.title-text {
  color: var(--el-color-primary);
  font-weight: 500;
}

.abstract-text {
  white-space: pre-wrap;
  line-height: 1.6;
  max-height: 160px;
  overflow-y: auto;
}

.citation-section {
  padding-bottom: 8px;
}
</style>
