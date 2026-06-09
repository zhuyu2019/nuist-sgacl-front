import { describe, expect, it } from 'vitest'
import {
  buildTableCommandNode,
  type TableNodeLike,
  type TableNodeTypeLike
} from './table-editing'

type MockAttrs = {
  text?: string
}

interface MockNode extends TableNodeLike {
  attrs?: MockAttrs
  children: MockNode[]
}

const createType = (name: string): TableNodeTypeLike => {
  return {
    name,
    create(attrs?: unknown, content?: unknown, marks?: unknown) {
      return createNode(name, attrs as MockAttrs | undefined, toChildren(content), marks)
    },
    createAndFill() {
      return createNode(name, { text: '' })
    }
  }
}

const tableType = createType('table')
const rowType = createType('tableRow')
const cellType = createType('tableCell')
const headerType = createType('tableHeader')

const schemaNodes = {
  tableCell: cellType,
  tableHeader: headerType
}

const toChildren = (content: unknown): MockNode[] => {
  if (Array.isArray(content)) return content as MockNode[]
  return []
}

const createNode = (
  typeName: string,
  attrs: MockAttrs = {},
  children: MockNode[] = [],
  marks?: unknown
): MockNode => {
  const typeMap: Record<string, TableNodeTypeLike> = {
    table: tableType,
    tableRow: rowType,
    tableCell: cellType,
    tableHeader: headerType
  }

  return {
    type: typeMap[typeName] ?? createType(typeName),
    attrs,
    marks,
    content: children,
    children,
    nodeSize: children.length + 2,
    childCount: children.length,
    child(index: number) {
      return children[index]
    },
    forEach(callback) {
      children.forEach((child, index) => callback(child, index, index))
    }
  }
}

const cell = (text: string, typeName = 'tableCell'): MockNode => createNode(typeName, { text })

const row = (...cells: MockNode[]): MockNode => createNode('tableRow', {}, cells)

const table = (...rows: MockNode[]): MockNode => createNode('table', {}, rows)

const rowTexts = (node: TableNodeLike): string[][] => {
  const rows: string[][] = []
  node.forEach((rowNode) => {
    const cells: string[] = []
    rowNode.forEach((cellNode) => {
      cells.push((cellNode.attrs as MockAttrs | undefined)?.text ?? '')
    })
    rows.push(cells)
  })
  return rows
}

const rowTypeNames = (node: TableNodeLike, rowIndex: number): string[] => {
  const names: string[] = []
  node.child(rowIndex).forEach((cellNode) => {
    names.push(cellNode.type.name)
  })
  return names
}

describe('Tiptap 表格快捷编辑工具', () => {
  it('在当前行下方新增空行并保持列数', () => {
    const source = table(row(cell('A1'), cell('B1')), row(cell('A2'), cell('B2')))
    const result = buildTableCommandNode(
      'addRowAfter',
      { tableNode: source, tablePos: 1, rowIndex: 0, cellIndex: 1 },
      schemaNodes
    )

    expect(result.success).toBe(true)
    expect(rowTexts(result.tableNode!)).toEqual([
      ['A1', 'B1'],
      ['', ''],
      ['A2', 'B2']
    ])
  })

  it('在当前列左侧新增空列并保持行数', () => {
    const source = table(row(cell('A1'), cell('B1')), row(cell('A2'), cell('B2')))
    const result = buildTableCommandNode(
      'addColumnBefore',
      { tableNode: source, tablePos: 1, rowIndex: 1, cellIndex: 1 },
      schemaNodes
    )

    expect(result.success).toBe(true)
    expect(rowTexts(result.tableNode!)).toEqual([
      ['A1', '', 'B1'],
      ['A2', '', 'B2']
    ])
  })

  it('删除当前行，最后一行时交给调用方删除整表', () => {
    const source = table(row(cell('A1')), row(cell('A2')))
    const result = buildTableCommandNode(
      'deleteRow',
      { tableNode: source, tablePos: 1, rowIndex: 0, cellIndex: 0 },
      schemaNodes
    )
    const singleRowResult = buildTableCommandNode(
      'deleteRow',
      { tableNode: table(row(cell('A1'))), tablePos: 1, rowIndex: 0, cellIndex: 0 },
      schemaNodes
    )

    expect(result.success).toBe(true)
    expect(rowTexts(result.tableNode!)).toEqual([['A2']])
    expect(singleRowResult).toMatchObject({ success: true, deleteTable: true })
  })

  it('删除当前列，最后一列时交给调用方删除整表', () => {
    const source = table(row(cell('A1'), cell('B1')), row(cell('A2'), cell('B2')))
    const result = buildTableCommandNode(
      'deleteColumn',
      { tableNode: source, tablePos: 1, rowIndex: 0, cellIndex: 1 },
      schemaNodes
    )
    const singleColumnResult = buildTableCommandNode(
      'deleteColumn',
      { tableNode: table(row(cell('A1'))), tablePos: 1, rowIndex: 0, cellIndex: 0 },
      schemaNodes
    )

    expect(result.success).toBe(true)
    expect(rowTexts(result.tableNode!)).toEqual([['A1'], ['A2']])
    expect(singleColumnResult).toMatchObject({ success: true, deleteTable: true })
  })

  it('切换当前行为表头，再次切换回普通单元格', () => {
    const source = table(row(cell('A1'), cell('B1')))
    const headerResult = buildTableCommandNode(
      'toggleHeaderRow',
      { tableNode: source, tablePos: 1, rowIndex: 0, cellIndex: 0 },
      schemaNodes
    )
    const bodyResult = buildTableCommandNode(
      'toggleHeaderRow',
      { tableNode: headerResult.tableNode!, tablePos: 1, rowIndex: 0, cellIndex: 0 },
      schemaNodes
    )

    expect(headerResult.success).toBe(true)
    expect(rowTypeNames(headerResult.tableNode!, 0)).toEqual(['tableHeader', 'tableHeader'])
    expect(bodyResult.success).toBe(true)
    expect(rowTypeNames(bodyResult.tableNode!, 0)).toEqual(['tableCell', 'tableCell'])
  })

  it('新增行优先使用普通单元格类型，避免复制表头类型', () => {
    const source = table(row(cell('H1', 'tableHeader'), cell('H2', 'tableHeader')))
    const result = buildTableCommandNode(
      'addRowAfter',
      { tableNode: source, tablePos: 1, rowIndex: 0, cellIndex: 0 },
      schemaNodes
    )

    expect(result.success).toBe(true)
    expect(rowTypeNames(result.tableNode!, 1)).toEqual(['tableCell', 'tableCell'])
  })
})
