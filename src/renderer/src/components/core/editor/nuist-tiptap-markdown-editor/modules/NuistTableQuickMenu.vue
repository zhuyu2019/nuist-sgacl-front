<template>
  <div
    v-if="showControls"
    class="nuist-table-edge-controls"
    @pointerdown.stop
    @pointerup.stop
    @mousedown.stop.prevent
    @mouseup.stop.prevent
    @click.stop.prevent
    @mouseenter="handleControlsEnter"
    @mouseleave="handleControlsLeave"
  >
    <div
      class="table-edge-handle table-edge-handle--column"
      :style="columnHandleStyle"
      title="列操作"
    >
      <button
        type="button"
        tabindex="-1"
        title="右侧新增列"
        @mousedown.stop.prevent
        @click.stop.prevent="runAction('addColumnAfter')"
      >
        <NuistSvgIcon icon="ri:add-line" :size="16" />
      </button>
      <button
        type="button"
        tabindex="-1"
        title="更多列操作"
        @mousedown.stop.prevent
        @click.stop.prevent="toggleColumnMenu"
      >
        <NuistSvgIcon icon="ri:more-line" :size="15" />
      </button>
      <div v-if="activeMenu === 'column'" class="table-edge-popover">
        <button type="button" tabindex="-1" @mousedown.stop.prevent @click.stop.prevent="runAction('addColumnBefore')">
          左侧新增列
        </button>
        <button type="button" tabindex="-1" @mousedown.stop.prevent @click.stop.prevent="runAction('addColumnAfter')">
          右侧新增列
        </button>
        <button
          class="danger"
          type="button"
          tabindex="-1"
          @mousedown.stop.prevent
          @click.stop.prevent="runAction('deleteColumn')"
        >
          删除当前列
        </button>
      </div>
    </div>

    <div class="table-edge-handle table-edge-handle--row" :style="rowHandleStyle" title="行操作">
      <button
        type="button"
        tabindex="-1"
        title="下方新增行"
        @mousedown.stop.prevent
        @click.stop.prevent="runAction('addRowAfter')"
      >
        <NuistSvgIcon icon="ri:add-line" :size="16" />
      </button>
      <button
        type="button"
        tabindex="-1"
        title="更多行操作"
        @mousedown.stop.prevent
        @click.stop.prevent="toggleRowMenu"
      >
        <NuistSvgIcon icon="ri:more-line" :size="15" />
      </button>
      <div v-if="activeMenu === 'row'" class="table-edge-popover">
        <button type="button" tabindex="-1" @mousedown.stop.prevent @click.stop.prevent="runAction('addRowBefore')">
          上方新增行
        </button>
        <button type="button" tabindex="-1" @mousedown.stop.prevent @click.stop.prevent="runAction('addRowAfter')">
          下方新增行
        </button>
        <button
          class="danger"
          type="button"
          tabindex="-1"
          @mousedown.stop.prevent
          @click.stop.prevent="runAction('deleteRow')"
        >
          删除当前行
        </button>
      </div>
    </div>

    <div class="table-edge-menu" :style="tableMenuStyle">
      <button
        type="button"
        tabindex="-1"
        title="表格操作"
        @mousedown.stop.prevent
        @click.stop.prevent="toggleTableMenu"
      >
        <NuistSvgIcon icon="ri:table-line" :size="15" />
        <NuistSvgIcon icon="ri:arrow-down-s-line" :size="13" />
      </button>
      <div v-if="activeMenu === 'table'" class="table-edge-popover table-edge-popover--right">
        <button type="button" tabindex="-1" @mousedown.stop.prevent @click.stop.prevent="runAction('toggleHeaderRow')">
          切换表头行
        </button>
        <button
          class="danger"
          type="button"
          tabindex="-1"
          @mousedown.stop.prevent
          @click.stop.prevent="runAction('deleteTable')"
        >
          删除表格
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import {
  buildTableCommandNode,
  type TableCommand,
  type TableCommandResult,
  type TableEditContext
} from '../utils/table-editing'

type ActiveMenu = 'row' | 'column' | 'table' | ''

interface ScrollSnapshot {
  wrap: HTMLElement
  scrollTop: number
  scrollLeft: number
}

interface Props {
  editor: Editor | null | undefined
  containerRef?: HTMLElement
  editable?: boolean
}

interface ActiveTableContext extends TableEditContext {
  table: HTMLTableElement
}

interface TableContextResult extends TableCommandResult {
  context?: ActiveTableContext
}

interface ActiveTableSnapshot {
  table: HTMLTableElement
  rowIndex: number
  cellIndex: number
  cellText: string
}

const props = withDefaults(defineProps<Props>(), {
  containerRef: undefined,
  editable: true
})

const activeCell = ref<HTMLTableCellElement | null>(null)
const activeTableSnapshot = ref<ActiveTableSnapshot | null>(null)
const activeMenu = ref<ActiveMenu>('')
const isPointerOverControls = ref(false)
let hideTimer: ReturnType<typeof setTimeout> | null = null
let hoverFrame = 0
let pendingHoverTarget: EventTarget | null = null
const geometry = ref({
  columnLeft: 0,
  columnTop: 0,
  rowLeft: 0,
  rowTop: 0,
  menuLeft: 0,
  menuTop: 0
})

const showControls = computed(() => {
  return props.editable && !!props.editor && !!activeCell.value
})

const columnHandleStyle = computed(() => ({
  left: `${geometry.value.columnLeft}px`,
  top: `${geometry.value.columnTop}px`
}))

const rowHandleStyle = computed(() => ({
  left: `${geometry.value.rowLeft}px`,
  top: `${geometry.value.rowTop}px`
}))

const tableMenuStyle = computed(() => ({
  left: `${geometry.value.menuLeft}px`,
  top: `${geometry.value.menuTop}px`
}))

const findTableCell = (target: EventTarget | null): HTMLTableCellElement | null => {
  if (!(target instanceof HTMLElement)) return null
  return target.closest<HTMLTableCellElement>('.ProseMirror td, .ProseMirror th')
}

const getActiveTable = (): HTMLTableElement | null => {
  return (
    activeTableSnapshot.value?.table ?? activeCell.value?.closest<HTMLTableElement>('table') ?? null
  )
}

const clearTableHighlights = (table = getActiveTable()): void => {
  table
    ?.querySelectorAll('.nuist-table-hover-row, .nuist-table-hover-column, .nuist-table-hover-cell')
    .forEach((cell) => {
      cell.classList.remove(
        'nuist-table-hover-row',
        'nuist-table-hover-column',
        'nuist-table-hover-cell'
      )
    })
}

const applyTableHighlights = (cell: HTMLTableCellElement): void => {
  const table = cell.closest<HTMLTableElement>('table')
  const row = cell.parentElement as HTMLTableRowElement | null
  if (!table || !row) return

  clearTableHighlights(table)
  const cellIndex = cell.cellIndex

  Array.from(row.cells).forEach((rowCell) => rowCell.classList.add('nuist-table-hover-row'))
  Array.from(table.rows).forEach((tableRow) => {
    const columnCell = tableRow.cells[cellIndex]
    columnCell?.classList.add('nuist-table-hover-column')
  })
  cell.classList.add('nuist-table-hover-cell')
}

const cancelHide = (): void => {
  if (!hideTimer) return
  clearTimeout(hideTimer)
  hideTimer = null
}

const hideControls = (): void => {
  clearTableHighlights()
  activeCell.value = null
  activeTableSnapshot.value = null
  activeMenu.value = ''
}

const getScrollWrap = (): HTMLElement | undefined => {
  return (
    props.containerRef?.closest<HTMLElement>('.editor-panel-wrap') ||
    props.containerRef?.closest<HTMLElement>('.editor-panel') ||
    undefined
  )
}

const captureScroll = (): ScrollSnapshot | null => {
  const wrap = getScrollWrap()
  if (!wrap) return null
  return {
    wrap,
    scrollTop: wrap.scrollTop,
    scrollLeft: wrap.scrollLeft
  }
}

const restoreScroll = (snapshot: ScrollSnapshot | null): void => {
  if (!snapshot) return

  const apply = () => {
    snapshot.wrap.scrollTop = snapshot.scrollTop
    snapshot.wrap.scrollLeft = snapshot.scrollLeft
  }

  apply()
  requestAnimationFrame(apply)
  requestAnimationFrame(() => requestAnimationFrame(apply))
  window.setTimeout(apply, 0)
  window.setTimeout(apply, 80)
  window.setTimeout(apply, 180)
}

const scheduleHide = (): void => {
  cancelHide()
  hideTimer = setTimeout(() => {
    if (!isPointerOverControls.value) {
      hideControls()
    }
  }, 260)
}

const updateGeometry = (cell: HTMLTableCellElement): void => {
  const container = props.containerRef
  const table = cell.closest<HTMLTableElement>('table')
  if (!container || !table) return

  const containerRect = container.getBoundingClientRect()
  const tableRect = table.getBoundingClientRect()
  const cellRect = cell.getBoundingClientRect()

  geometry.value = {
    columnLeft: cellRect.left - containerRect.left + cellRect.width / 2 - 34,
    columnTop: tableRect.top - containerRect.top - 46,
    rowLeft: tableRect.left - containerRect.left - 70,
    rowTop: cellRect.top - containerRect.top + cellRect.height / 2 - 14,
    menuLeft: tableRect.right - containerRect.left + 12,
    menuTop: tableRect.top - containerRect.top - 46
  }
}

const updateActiveCellFromTarget = (target: EventTarget | null): void => {
  const targetEl = target as HTMLElement | null
  if (targetEl?.closest('.nuist-table-edge-controls')) return

  const cell = findTableCell(targetEl)
  if (!cell) {
    if (!isPointerOverControls.value) {
      scheduleHide()
    }
    return
  }

  cancelHide()
  if (activeCell.value === cell) return

  activeCell.value = cell
  const table = cell.closest<HTMLTableElement>('table')
  const row = cell.parentElement as HTMLTableRowElement | null
  activeTableSnapshot.value =
    table && row
      ? {
          table,
          rowIndex: row.rowIndex,
          cellIndex: cell.cellIndex,
          cellText: cell.textContent?.trim() ?? ''
        }
      : null
  updateGeometry(cell)
  applyTableHighlights(cell)
}

const handleMouseMove = (event: MouseEvent): void => {
  pendingHoverTarget = event.target
  if (hoverFrame) return

  hoverFrame = requestAnimationFrame(() => {
    hoverFrame = 0
    updateActiveCellFromTarget(pendingHoverTarget)
    pendingHoverTarget = null
  })
}

const handleMouseLeave = (): void => {
  if (isPointerOverControls.value) return
  scheduleHide()
}

const handleControlsEnter = (): void => {
  isPointerOverControls.value = true
  cancelHide()
}

const handleControlsLeave = (): void => {
  isPointerOverControls.value = false
  scheduleHide()
}

const bindContainerEvents = (container?: HTMLElement): void => {
  container?.addEventListener('mousemove', handleMouseMove)
  container?.addEventListener('mouseleave', handleMouseLeave)
}

const unbindContainerEvents = (container?: HTMLElement): void => {
  container?.removeEventListener('mousemove', handleMouseMove)
  container?.removeEventListener('mouseleave', handleMouseLeave)
}

watch(
  () => props.containerRef,
  (container, previousContainer) => {
    unbindContainerEvents(previousContainer)
    bindContainerEvents(container)
  },
  { immediate: true }
)

watch(
  () => props.editable,
  (editable) => {
    if (!editable) {
      hideControls()
    }
  }
)

const getActiveTableContext = (): TableContextResult => {
  const instance = props.editor
  const cell = activeCell.value
  const snapshot = activeTableSnapshot.value
  const table = snapshot?.table ?? cell?.closest<HTMLTableElement>('table')
  const row = cell?.parentElement as HTMLTableRowElement | null
  const proseMirror = props.containerRef?.querySelector<HTMLElement>('.ProseMirror')

  if (!instance) return { success: false, reason: 'missing-editor' }
  if (!cell) return { success: false, reason: 'missing-active-cell' }
  if (!table) {
    return {
      success: false,
      reason: `missing-dom-table:cellTag=${cell.tagName},connected=${cell.isConnected},parent=${cell.parentElement?.tagName ?? 'none'}`
    }
  }
  if (!snapshot && !row) return { success: false, reason: 'missing-dom-row' }
  if (!proseMirror) return { success: false, reason: 'missing-prosemirror-root' }

  const tableIndex = Array.from(proseMirror.querySelectorAll<HTMLTableElement>('table')).indexOf(
    table
  )
  if (tableIndex < 0) return { success: false, reason: 'dom-table-not-in-prosemirror-root' }

  let currentTableIndex = -1
  let tableNode: any = null
  let tablePos = -1

  instance.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'table') return true

    currentTableIndex += 1
    if (currentTableIndex === tableIndex) {
      tableNode = node
      tablePos = pos
      return false
    }

    return false
  })

  if (!tableNode || tablePos < 0) {
    return {
      success: false,
      reason: `doc-table-not-found:index=${tableIndex},docTables=${currentTableIndex + 1}`
    }
  }

  return {
    success: true,
    context: {
      table,
      tableNode,
      tablePos,
      rowIndex: snapshot?.rowIndex ?? row?.rowIndex ?? 0,
      cellIndex: snapshot?.cellIndex ?? cell.cellIndex
    }
  }
}

const replaceTableNode = (context: ActiveTableContext, nextTableNode: any): TableCommandResult => {
  const instance = props.editor
  if (!instance) return { success: false, reason: 'missing-editor' }

  const tr = instance.state.tr.replaceWith(
    context.tablePos,
    context.tablePos + context.tableNode.nodeSize,
    nextTableNode
  )
  instance.view.dispatch(tr)
  return { success: true }
}

const deleteTableNode = (context: ActiveTableContext): TableCommandResult => {
  const instance = props.editor
  if (!instance) return { success: false, reason: 'missing-editor' }

  const tr = instance.state.tr.delete(
    context.tablePos,
    context.tablePos + context.tableNode.nodeSize
  )
  instance.view.dispatch(tr)
  return { success: true }
}

const applyTableCommandDirectly = (command: TableCommand): TableCommandResult => {
  const contextResult = getActiveTableContext()
  if (!contextResult.success || !contextResult.context) {
    return { success: false, reason: contextResult.reason ?? 'missing-table-context' }
  }

  const { context } = contextResult
  const result = buildTableCommandNode(command, context, props.editor?.state.schema.nodes)

  if (!result.success) return result
  if (result.deleteTable) return deleteTableNode(context)
  if (!result.tableNode) return { success: false, reason: 'missing-next-table-node' }

  return replaceTableNode(context, result.tableNode)
}

const refreshAfterAction = (
  command: TableCommand,
  scrollSnapshot: ScrollSnapshot | null,
  previousTable: HTMLTableElement | null
): void => {
  restoreScroll(scrollSnapshot)
  activeMenu.value = ''

  if (command === 'deleteTable') {
    clearTableHighlights(previousTable)
    activeCell.value = null
    return
  }

  if (command === 'deleteRow' || command === 'deleteColumn') {
    clearTableHighlights(previousTable)
    activeCell.value = null
    return
  }

  if (activeCell.value?.isConnected) {
    updateGeometry(activeCell.value)
    applyTableHighlights(activeCell.value)
  }
}

const runAction = (command: TableCommand): void => {
  const instance = props.editor
  const scrollSnapshot = captureScroll()
  const previousTable = getActiveTable()

  if (!instance) return

  const result = applyTableCommandDirectly(command)
  restoreScroll(scrollSnapshot)
  if (!result.success) return

  refreshAfterAction(command, scrollSnapshot, previousTable)
}

const toggleColumnMenu = (): void => {
  activeMenu.value = activeMenu.value === 'column' ? '' : 'column'
}

const toggleRowMenu = (): void => {
  activeMenu.value = activeMenu.value === 'row' ? '' : 'row'
}

const toggleTableMenu = (): void => {
  activeMenu.value = activeMenu.value === 'table' ? '' : 'table'
}

onBeforeUnmount(() => {
  cancelHide()
  if (hoverFrame) {
    cancelAnimationFrame(hoverFrame)
  }
  clearTableHighlights()
  unbindContainerEvents(props.containerRef)
})
</script>

<style scoped lang="scss">
.nuist-table-edge-controls {
  position: absolute;
  inset: 0;
  z-index: 12;
  pointer-events: none;
}

.table-edge-handle,
.table-edge-menu {
  position: absolute;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  pointer-events: auto;
}

.table-edge-handle > button,
.table-edge-menu > button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 28px;
  height: 28px;
  padding: 0 7px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.96);
  color: var(--el-text-color-regular);
  cursor: pointer;
  backdrop-filter: blur(12px);
  transition:
    color 0.16s ease,
    border-color 0.16s ease,
    transform 0.16s ease;

  &:hover {
    border-color: rgba(64, 158, 255, 0.42);
    color: var(--el-color-primary);
    transform: translateY(-1px);
  }
}

.table-edge-popover {
  position: absolute;
  left: 0;
  top: 34px;
  display: grid;
  min-width: 128px;
  padding: 5px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.16);
  backdrop-filter: blur(14px);

  &--right {
    left: auto;
    right: 0;
  }

  button {
    height: 30px;
    padding: 0 10px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--el-text-color-regular);
    font-size: 12px;
    text-align: left;
    cursor: pointer;

    &:hover {
      background: var(--el-fill-color-light);
      color: var(--el-color-primary);
    }

    &.danger:hover {
      background: rgba(245, 108, 108, 0.1);
      color: var(--el-color-danger);
    }
  }
}

:global(.dark) {
  .table-edge-handle > button,
  .table-edge-menu > button {
    border-color: rgba(148, 163, 184, 0.18);
    background: rgba(22, 27, 34, 0.96);
  }

  .table-edge-popover {
    border-color: rgba(148, 163, 184, 0.18);
    background: rgba(22, 27, 34, 0.96);
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.3);
  }
}
</style>
