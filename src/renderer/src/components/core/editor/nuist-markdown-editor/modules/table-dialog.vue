<template>
  <ElDialog
    v-model="visible"
    title="插入表格"
    width="680px"
    align-center
    :close-on-click-modal="true"
  >
    <div class="table-creator">
      <div class="left-section">
        <div class="grid-label">点击选择尺寸（最多 8×8）</div>
        <div class="table-grid">
          <div v-for="row in 8" :key="row" class="grid-row">
            <div
              v-for="col in 8"
              :key="col"
              class="grid-cell"
              :class="{ active: isCellActive(row, col), 'over-limit': isCellOverLimit(row, col) }"
              @mouseenter="handleHover(row, col)"
              @mouseleave="handleLeave"
              @click="handleSelect(row, col)"
            ></div>
          </div>
        </div>
        <div class="selection-info">
          <span class="highlight">{{ selectedRows }}</span> 行 ×
          <span class="highlight">{{ selectedCols }}</span> 列
        </div>
        <div v-if="isOverLimit" class="over-hint">更多行列请在右侧设置</div>
      </div>

      <ElDivider direction="vertical" class="divider" />

      <div class="right-section">
        <ElForm label-width="80px" label-position="left" class="table-form">
          <ElFormItem label="行数">
            <ElInputNumber
              v-model="selectedRows"
              :min="1"
              :max="20"
              controls-position="right"
              style="width: 100px"
            />
          </ElFormItem>
          <ElFormItem label="列数">
            <ElInputNumber
              v-model="selectedCols"
              :min="1"
              :max="10"
              controls-position="right"
              style="width: 100px"
            />
          </ElFormItem>
          <ElFormItem label="包含表头">
            <ElSwitch v-model="hasHeader" inline-prompt active-text="是" inactive-text="否" />
          </ElFormItem>
          <ElFormItem label="填充模式">
            <ElRadioGroup v-model="fillMode" size="small">
              <ElRadioButton label="empty">留空</ElRadioButton>
              <ElRadioButton label="placeholder">占位</ElRadioButton>
              <ElRadioButton label="coord">行列号</ElRadioButton>
            </ElRadioGroup>
          </ElFormItem>
          <ElFormItem label="对齐方式">
            <ElRadioGroup v-model="tableAlign" size="small">
              <ElRadioButton label="left">L</ElRadioButton>
              <ElRadioButton label="center">C</ElRadioButton>
              <ElRadioButton label="right">R</ElRadioButton>
            </ElRadioGroup>
          </ElFormItem>
        </ElForm>
      </div>
    </div>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" @click="handleConfirm">插入</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
interface Props {
  visible?: boolean
}

interface Emits {
  (e: 'update:visible', val: boolean): void
  (e: 'insert', table: string): void
}

const props = withDefaults(defineProps<Props>(), {
  visible: false
})

const emit = defineEmits<Emits>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const selectedRows = ref(3)
const selectedCols = ref(3)
const hoverRows = ref(0)
const hoverCols = ref(0)
const hasHeader = ref(true)
const fillMode = ref<'empty' | 'placeholder' | 'coord'>('placeholder')
const tableAlign = ref<'left' | 'center' | 'right'>('left')

const clampedRows = computed(() => Math.min(selectedRows.value, 8))
const clampedCols = computed(() => Math.min(selectedCols.value, 8))
const isOverLimit = computed(() => selectedRows.value > 8 || selectedCols.value > 8)

const isCellActive = (row: number, col: number): boolean => {
  if (hoverRows.value > 0) {
    return row <= hoverRows.value && col <= hoverCols.value
  }
  return row <= clampedRows.value && col <= clampedCols.value
}

const isCellOverLimit = (row: number, col: number): boolean => {
  return row > clampedRows.value || col > clampedCols.value
}

const handleHover = (row: number, col: number) => {
  hoverRows.value = row
  hoverCols.value = col
}

const handleLeave = () => {
  hoverRows.value = 0
  hoverCols.value = 0
}

const handleSelect = (row: number, col: number) => {
  selectedRows.value = row
  selectedCols.value = col
  hoverRows.value = 0
  hoverCols.value = 0
}

const getCellContent = (dataRowIndex: number, colIndex: number): string => {
  if (fillMode.value === 'empty') return ''
  if (fillMode.value === 'placeholder') return ' 内容 '
  return ` R${dataRowIndex}C${colIndex} `
}

const getAlignSeparator = (): string => {
  if (tableAlign.value === 'left') return ' :--- '
  if (tableAlign.value === 'center') return ' :---: '
  return ' ---: '
}

const escapeHtml = (value: string): string => {
  return value
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const getCellAlignAttribute = (): string => {
  if (tableAlign.value === 'left') return ''
  return ` style="text-align:${tableAlign.value};"`
}

const generateHtmlTable = (rows: number, cols: number): string => {
  const alignAttribute = getCellAlignAttribute()
  const lines = ['<table>', '<tbody>']

  for (let r = 1; r <= rows; r++) {
    const cells: string[] = []
    for (let c = 1; c <= cols; c++) {
      cells.push(`<td${alignAttribute}>${escapeHtml(getCellContent(r, c))}</td>`)
    }
    lines.push(`<tr>${cells.join('')}</tr>`)
  }

  lines.push('</tbody>', '</table>')
  return lines.join('\n')
}

const generateTable = (rows: number, cols: number): string => {
  if (!hasHeader.value) {
    return generateHtmlTable(rows, cols)
  }

  const lines: string[] = []
  const alignSep = getAlignSeparator()

  const headerCells: string[] = []
  for (let c = 1; c <= cols; c++) {
    headerCells.push(getCellContent(0, c))
  }
  lines.push(`|${headerCells.join('|')}|`)

  const sepCells = Array(cols).fill(alignSep)
  lines.push(`|${sepCells.join('|')}|`)

  for (let r = 1; r < rows; r++) {
    const cells: string[] = []
    for (let c = 1; c <= cols; c++) {
      cells.push(getCellContent(r, c))
    }
    lines.push(`|${cells.join('|')}|`)
  }

  return lines.join('\n')
}

const handleConfirm = () => {
  emit('insert', generateTable(selectedRows.value, selectedCols.value))
  visible.value = false
}

watch(visible, (val) => {
  if (val) {
    selectedRows.value = 3
    selectedCols.value = 3
    hoverRows.value = 0
    hoverCols.value = 0
    hasHeader.value = true
    fillMode.value = 'placeholder'
    tableAlign.value = 'left'
  }
})
</script>

<style scoped lang="scss">
@use '../styles/table-dialog.scss';
</style>
