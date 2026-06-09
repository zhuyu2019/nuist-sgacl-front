export type TableCommand =
  | 'addColumnBefore'
  | 'addColumnAfter'
  | 'addRowBefore'
  | 'addRowAfter'
  | 'deleteColumn'
  | 'deleteRow'
  | 'toggleHeaderRow'
  | 'deleteTable'

export interface TableCommandResult {
  success: boolean
  reason?: string
}

export interface TableNodeTypeLike {
  name: string
  create: (attrs?: unknown, content?: unknown, marks?: unknown) => TableNodeLike
  createAndFill?: () => TableNodeLike | null
}

export interface TableNodeLike {
  type: TableNodeTypeLike
  attrs?: unknown
  marks?: unknown
  content?: unknown
  nodeSize: number
  childCount: number
  child: (index: number) => TableNodeLike
  forEach: (callback: (node: TableNodeLike, offset: number, index: number) => void) => void
}

export interface TableSchemaNodesLike {
  tableCell?: TableNodeTypeLike
  table_cell?: TableNodeTypeLike
  tableHeader?: TableNodeTypeLike
  table_header?: TableNodeTypeLike
}

export interface TableEditContext {
  tableNode: TableNodeLike
  tablePos: number
  rowIndex: number
  cellIndex: number
}

export interface TableBuildResult extends TableCommandResult {
  tableNode?: TableNodeLike
  deleteTable?: boolean
}

const getTableCellType = (schemaNodes?: TableSchemaNodesLike): TableNodeTypeLike | undefined => {
  return schemaNodes?.tableCell ?? schemaNodes?.table_cell
}

const getTableHeaderType = (schemaNodes?: TableSchemaNodesLike): TableNodeTypeLike | undefined => {
  return schemaNodes?.tableHeader ?? schemaNodes?.table_header
}

const getSchemaNodeNames = (schemaNodes?: TableSchemaNodesLike): string => {
  return Object.keys(schemaNodes ?? {}).join(',')
}

const isHeaderCellTypeName = (name: string): boolean => {
  return name === 'tableHeader' || name === 'table_header'
}

const getChildSafely = (node: TableNodeLike | undefined, index: number): TableNodeLike | null => {
  if (!node || index < 0 || index >= node.childCount) return null
  return node.child(index)
}

const findBodyCellTypeFromTable = (tableNode: TableNodeLike): TableNodeTypeLike | null => {
  let cellType: TableNodeTypeLike | null = null

  tableNode.forEach((rowNode) => {
    if (cellType) return
    rowNode.forEach((cellNode) => {
      if (!cellType && !isHeaderCellTypeName(cellNode.type.name)) {
        cellType = cellNode.type
      }
    })
  })

  return cellType
}

const createEmptyCell = (
  schemaNodes: TableSchemaNodesLike | undefined,
  sourceCell?: TableNodeLike | null,
  preferredType?: TableNodeTypeLike | null
): TableNodeLike | null => {
  const cellType =
    preferredType ?? sourceCell?.type ?? getTableCellType(schemaNodes) ?? getTableHeaderType(schemaNodes)
  if (!cellType) return null

  return cellType.createAndFill?.() ?? cellType.create()
}

const cloneRowWithCells = (rowNode: TableNodeLike, cells: TableNodeLike[]): TableNodeLike => {
  return rowNode.type.create(rowNode.attrs, cells, rowNode.marks)
}

const createTableWithRows = (tableNode: TableNodeLike, rows: TableNodeLike[]): TableNodeLike => {
  return tableNode.type.create(tableNode.attrs, rows)
}

const addRow = (
  context: TableEditContext,
  schemaNodes: TableSchemaNodesLike | undefined,
  offset: 0 | 1
): TableBuildResult => {
  const rows: TableNodeLike[] = []
  const sourceRow = getChildSafely(context.tableNode, context.rowIndex)
  const columnCount = sourceRow?.childCount ?? 0
  if (!sourceRow || columnCount <= 0) {
    return { success: false, reason: 'invalid-source-row' }
  }

  const bodyCellType = getTableCellType(schemaNodes) ?? findBodyCellTypeFromTable(context.tableNode)
  const newCells = Array.from({ length: columnCount }, (_, index) => {
    return createEmptyCell(schemaNodes, getChildSafely(sourceRow, index), bodyCellType)
  })

  if (newCells.some((cell) => !cell)) {
    return {
      success: false,
      reason: `create-row-cell-failed:schema=${getSchemaNodeNames(schemaNodes)}`
    }
  }

  const newRow = cloneRowWithCells(sourceRow, newCells as TableNodeLike[])

  context.tableNode.forEach((rowNode, _offset, rowIndex) => {
    if (rowIndex === context.rowIndex && offset === 0) rows.push(newRow)
    rows.push(rowNode)
    if (rowIndex === context.rowIndex && offset === 1) rows.push(newRow)
  })

  return { success: true, tableNode: createTableWithRows(context.tableNode, rows) }
}

const addColumn = (
  context: TableEditContext,
  schemaNodes: TableSchemaNodesLike | undefined,
  offset: 0 | 1
): TableBuildResult => {
  const rows: TableNodeLike[] = []
  let failedReason = ''

  context.tableNode.forEach((rowNode) => {
    if (failedReason) return

    const cells: TableNodeLike[] = []
    const sourceCell = getChildSafely(
      rowNode,
      Math.min(context.cellIndex, Math.max(rowNode.childCount - 1, 0))
    )
    const newCell = createEmptyCell(schemaNodes, sourceCell)
    if (!newCell) {
      failedReason = `create-column-cell-failed:schema=${getSchemaNodeNames(schemaNodes)}`
      return
    }

    rowNode.forEach((cellNode, _offset, cellIndex) => {
      if (cellIndex === context.cellIndex && offset === 0) cells.push(newCell)
      cells.push(cellNode)
      if (cellIndex === context.cellIndex && offset === 1) cells.push(newCell)
    })

    rows.push(cloneRowWithCells(rowNode, cells))
  })

  if (failedReason) return { success: false, reason: failedReason }
  if (rows.length !== context.tableNode.childCount) {
    return { success: false, reason: 'row-count-mismatch-after-column-build' }
  }

  return { success: true, tableNode: createTableWithRows(context.tableNode, rows) }
}

const deleteRow = (context: TableEditContext): TableBuildResult => {
  if (context.tableNode.childCount <= 1) return { success: true, deleteTable: true }

  const rows: TableNodeLike[] = []
  context.tableNode.forEach((rowNode, _offset, rowIndex) => {
    if (rowIndex !== context.rowIndex) rows.push(rowNode)
  })

  return { success: true, tableNode: createTableWithRows(context.tableNode, rows) }
}

const deleteColumn = (context: TableEditContext): TableBuildResult => {
  const firstRow = getChildSafely(context.tableNode, 0)
  if (!firstRow || firstRow.childCount <= 1) return { success: true, deleteTable: true }

  const rows: TableNodeLike[] = []
  context.tableNode.forEach((rowNode) => {
    const cells: TableNodeLike[] = []
    rowNode.forEach((cellNode, _offset, cellIndex) => {
      if (cellIndex !== context.cellIndex) cells.push(cellNode)
    })
    rows.push(cloneRowWithCells(rowNode, cells))
  })

  return { success: true, tableNode: createTableWithRows(context.tableNode, rows) }
}

const toggleHeaderRow = (
  context: TableEditContext,
  schemaNodes: TableSchemaNodesLike | undefined
): TableBuildResult => {
  const headerType = getTableHeaderType(schemaNodes)
  const bodyType = getTableCellType(schemaNodes)
  const targetRow = getChildSafely(context.tableNode, context.rowIndex)
  if (!headerType || !bodyType) return { success: false, reason: 'missing-header-or-body-type' }
  if (!targetRow) return { success: false, reason: 'invalid-target-row' }

  const rows: TableNodeLike[] = []
  const shouldUseHeader = Array.from({ length: targetRow.childCount }).some((_, index) => {
    return !isHeaderCellTypeName(targetRow.child(index).type.name)
  })

  context.tableNode.forEach((rowNode, _offset, rowIndex) => {
    if (rowIndex !== context.rowIndex) {
      rows.push(rowNode)
      return
    }

    const cells: TableNodeLike[] = []
    rowNode.forEach((cellNode) => {
      const nextType = shouldUseHeader ? headerType : bodyType
      cells.push(nextType.create(cellNode.attrs, cellNode.content, cellNode.marks))
    })
    rows.push(cloneRowWithCells(rowNode, cells))
  })

  return { success: true, tableNode: createTableWithRows(context.tableNode, rows) }
}

export const buildTableCommandNode = (
  command: TableCommand,
  context: TableEditContext,
  schemaNodes?: TableSchemaNodesLike
): TableBuildResult => {
  switch (command) {
    case 'addColumnBefore':
      return addColumn(context, schemaNodes, 0)
    case 'addColumnAfter':
      return addColumn(context, schemaNodes, 1)
    case 'addRowBefore':
      return addRow(context, schemaNodes, 0)
    case 'addRowAfter':
      return addRow(context, schemaNodes, 1)
    case 'deleteColumn':
      return deleteColumn(context)
    case 'deleteRow':
      return deleteRow(context)
    case 'toggleHeaderRow':
      return toggleHeaderRow(context, schemaNodes)
    case 'deleteTable':
      return { success: true, deleteTable: true }
  }
}
