<template>
  <ElDialog v-model="dialogVisible" title="引用导出" width="640px" append-to-body destroy-on-close>
    <div style="margin-bottom: 16px; display: flex; gap: 8px; align-items: center">
      <span style="font-size: 13px; color: var(--el-text-color-secondary); white-space: nowrap"
        >格式：</span
      >
      <ElSelect v-model="format" size="small" style="width: 140px">
        <ElOption value="gb7714" label="GB/T 7714" />
        <ElOption value="apa" label="APA 7th" />
        <ElOption value="mla" label="MLA 9th" />
        <ElOption value="chicago" label="Chicago 17th" />
        <ElOption value="bibtex" label="BibTeX" />
      </ElSelect>
      <div style="flex: 1" />
      <ElButton size="small" @click="handleCopy" :disabled="!citationText">复制</ElButton>
      <ElButton size="small" type="primary" @click="handleDownload" :disabled="!citationText"
        >下载 .bib</ElButton
      >
    </div>
    <ElInput
      v-model="citationText"
      type="textarea"
      :rows="10"
      readonly
      style="font-family: var(--el-font-family-mono, monospace); font-size: 13px"
    />
  </ElDialog>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { fetchCitation, fetchExportBib } from '@/api/paper-manage'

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

const format = ref('gb7714')
const citationText = ref('')
const bibtexText = ref('')

watch(dialogVisible, (val) => {
  if (val) {
    format.value = 'gb7714'
    citationText.value = ''
    bibtexText.value = ''
    loadCitation()
  }
})

watch(format, () => {
  if (dialogVisible.value) loadCitation()
})

const loadCitation = async () => {
  try {
    const res = await fetchCitation(props.paperId, format.value)
    citationText.value = res.text
    bibtexText.value = res.bibtex
  } catch {
    citationText.value = '加载失败'
  }
}

const handleCopy = async () => {
  try {
    await navigator.clipboard.writeText(citationText.value)
    ElMessage.success('已复制到剪贴板')
  } catch {
    ElMessage.error('复制失败')
  }
}

const handleDownload = async () => {
  try {
    const res = await fetchExportBib(props.paperId)
    const baseUrl = import.meta.env.VITE_API_PROXY_URL || window.location.origin
    window.api?.openDownloadWindow(`${baseUrl}${res.url}`, res.name)
  } catch {
    ElMessage.error('下载失败')
  }
}
</script>
