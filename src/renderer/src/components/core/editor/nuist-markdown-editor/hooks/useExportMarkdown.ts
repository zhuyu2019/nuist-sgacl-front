import { ElMessage } from 'element-plus'

export function useExportMarkdown(
  content: import('vue').ComputedRef<string> | import('vue').Ref<string>,
  noteTitle: import('vue').Ref<string>
) {
  const exportMarkdown = () => {
    const blob = new Blob([content.value], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = (noteTitle.value || '笔记') + '.md'
    a.click()
    URL.revokeObjectURL(url)
    ElMessage.success('导出成功')
  }

  return { exportMarkdown }
}
