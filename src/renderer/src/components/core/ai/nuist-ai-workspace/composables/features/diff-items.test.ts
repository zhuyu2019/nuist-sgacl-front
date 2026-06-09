import { describe, expect, it } from 'vitest'
import {
  collectDiffItems,
  detectDiffRisk,
  inferDiffOperationType,
  inferVerificationSuggestions,
  summarizeDiffWorkbench,
  type DiffItem
} from './diff-items'

const diffResult = {
  path: 'sandbox/test.md',
  replacements: 1,
  bytesBefore: 5,
  bytesAfter: 5,
  diff: '--- a/sandbox/test.md\n+++ b/sandbox/test.md\n@@ -1 +1 @@\n-hello\n+world'
}

describe('diff item 收集', () => {
  it('从工具段落中收集 file_preview 结果', () => {
    const items = collectDiffItems({
      id: 'msg-1',
      segments: [
        {
          type: 'tool',
          calls: [
            {
              id: 'call-1',
              name: 'file_preview',
              arguments: {
                path: 'sandbox/test.md',
                oldText: 'hello',
                newText: 'world'
              },
              result: JSON.stringify(diffResult)
            }
          ]
        }
      ]
    })

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      batchId: 'msg-1',
      path: 'sandbox/test.md',
      replacements: 1,
      oldText: 'hello',
      newText: 'world'
    })
    expect(items[0].id).toContain('msg-1:call-1:sandbox/test.md:')
  })

  it('从工具段落中收集 file_preview 多步结果', () => {
    const items = collectDiffItems({
      id: 'msg-multi',
      segments: [
        {
          type: 'tool',
          calls: [
            {
              id: 'call-multi',
              name: 'file_preview',
              arguments: {
                path: 'sandbox/test.md',
                edits: [
                  { oldText: 'hello', newText: 'hi' },
                  { oldText: 'world', newText: 'there' }
                ]
              },
              result: JSON.stringify({
                ...diffResult,
                replacements: 2,
                editsApplied: 2,
                edits: [
                  { oldText: 'hello', newText: 'hi', replaceAll: false },
                  { oldText: 'world', newText: 'there', replaceAll: false }
                ]
              })
            }
          ]
        }
      ]
    })

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      batchId: 'msg-multi',
      path: 'sandbox/test.md',
      replacements: 2,
      edits: [
        { oldText: 'hello', newText: 'hi', replaceAll: false },
        { oldText: 'world', newText: 'there', replaceAll: false }
      ]
    })
  })

  it('从 agentEvents 的 tool.call 和 tool.result 中兜底收集', () => {
    const items = collectDiffItems({
      id: 'msg-2',
      agentEvents: [
        {
          type: 'tool.call',
          data: {
            callId: 'call-2',
            name: 'file_preview',
            args: {
              path: 'sandbox/test.md',
              oldText: 'hello',
              newText: 'world'
            }
          }
        },
        {
          type: 'tool.result',
          data: {
            callId: 'call-2',
            name: 'file_preview',
            result: diffResult
          }
        }
      ]
    })

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      batchId: 'msg-2',
      path: 'sandbox/test.md',
      oldText: 'hello',
      newText: 'world'
    })
  })

  it('从审批事件中收集写入工具预览', () => {
    const items = collectDiffItems({
      id: 'msg-preview-event',
      agentEvents: [
        {
          type: 'tool.call',
          data: {
            callId: 'call-preview',
            name: 'edit_file',
            args: {
              path: 'sandbox/test.md',
              oldText: 'hello',
              newText: 'world'
            }
          }
        },
        {
          type: 'tool.approval.required',
          data: {
            callId: 'call-preview',
            name: 'edit_file',
            previewChange: diffResult
          }
        }
      ]
    })

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      batchId: 'msg-preview-event',
      path: 'sandbox/test.md',
      replacements: 1,
      oldText: 'hello',
      newText: 'world'
    })
  })

  it('从流式工具段落中收集多步编辑预览', () => {
    const items = collectDiffItems({
      id: 'msg-preview-segment',
      segments: [
        {
          type: 'tool',
          calls: [
            {
              id: 'call-preview-multi',
              name: 'multi_edit',
              arguments: {
                path: 'sandbox/test.md',
                edits: [
                  { oldText: 'hello', newText: 'hi' },
                  { oldText: 'world', newText: 'there' }
                ]
              },
              previewChange: {
                ...diffResult,
                replacements: 2,
                editsApplied: 2,
                edits: [
                  { oldText: 'hello', newText: 'hi', replaceAll: false },
                  { oldText: 'world', newText: 'there', replaceAll: false }
                ]
              }
            }
          ]
        }
      ]
    })

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      batchId: 'msg-preview-segment',
      path: 'sandbox/test.md',
      replacements: 2,
      edits: [
        { oldText: 'hello', newText: 'hi', replaceAll: false },
        { oldText: 'world', newText: 'there', replaceAll: false }
      ]
    })
  })

  it('同时存在 segments 与 agentEvents 时按稳定 id 去重', () => {
    const message = {
      id: 'msg-3',
      segments: [
        {
          type: 'tool',
          calls: [
            {
              id: 'call-3',
              name: 'file_preview',
              arguments: { path: 'sandbox/test.md', oldText: 'hello', newText: 'world' },
              result: JSON.stringify(diffResult)
            }
          ]
        }
      ],
      agentEvents: [
        {
          type: 'tool.call',
          data: {
            callId: 'call-3',
            name: 'file_preview',
            args: { path: 'sandbox/test.md', oldText: 'hello', newText: 'world' }
          }
        },
        {
          type: 'tool.result',
          data: {
            callId: 'call-3',
            name: 'file_preview',
            result: diffResult
          }
        }
      ]
    }

    expect(collectDiffItems(message)).toHaveLength(1)
  })

  it('同一路径同一份 diff 同时存在预览工具和写入审批时，优先保留写入审批项', () => {
    const items = collectDiffItems({
      id: 'msg-merge-preview',
      segments: [
        {
          type: 'tool',
          calls: [
            {
              id: 'call-preview',
              name: 'file_preview',
              arguments: { path: 'sandbox/test.md', oldText: 'hello', newText: 'world' },
              result: JSON.stringify(diffResult)
            },
            {
              id: 'call-edit',
              name: 'edit_file',
              arguments: { path: 'sandbox/test.md', oldText: 'hello', newText: 'world' },
              previewChange: diffResult,
              approvalId: 'approval-1',
              status: 'approval_required'
            }
          ]
        }
      ]
    })

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      source: 'write-preview',
      approvalId: 'approval-1',
      writeStatus: 'approval_required',
      path: 'sandbox/test.md',
      oldText: 'hello',
      newText: 'world'
    })
  })

  it('同一路径不同 diff 仍然分别保留', () => {
    const items = collectDiffItems({
      id: 'msg-keep-both',
      segments: [
        {
          type: 'tool',
          calls: [
            {
              id: 'call-preview',
              name: 'file_preview',
              arguments: { path: 'sandbox/test.md', oldText: 'hello', newText: 'world' },
              result: JSON.stringify(diffResult)
            },
            {
              id: 'call-edit',
              name: 'edit_file',
              arguments: { path: 'sandbox/test.md', oldText: 'world', newText: 'there' },
              previewChange: {
                ...diffResult,
                diff: '--- a/sandbox/test.md\n+++ b/sandbox/test.md\n@@ -1 +1 @@\n-world\n+there'
              },
              approvalId: 'approval-2',
              status: 'approval_required'
            }
          ]
        }
      ]
    })

    expect(items).toHaveLength(2)
    expect(items.map((item) => item.source)).toEqual(['diff-tool', 'write-preview'])
  })

  it('忽略非 diff 工具和没有 diff 内容的结果', () => {
    const items = collectDiffItems({
      id: 'msg-4',
      segments: [
        {
          type: 'tool',
          calls: [
            {
              id: 'call-read',
              name: 'read_file',
              arguments: { path: 'sandbox/test.md' },
              result: JSON.stringify({ path: 'sandbox/test.md', content: 'hello' })
            },
            {
              id: 'call-empty',
              name: 'file_preview',
              arguments: { path: 'sandbox/test.md' },
              result: JSON.stringify({ path: 'sandbox/test.md' })
            }
          ]
        }
      ]
    })

    expect(items).toHaveLength(0)
  })
})

describe('diff 工作台规则', () => {
  const createItem = (overrides: Partial<DiffItem> = {}): DiffItem => ({
    id: 'item-1',
    batchId: 'msg-1',
    path: 'src/renderer/src/demo.ts',
    replacements: 1,
    bytesBefore: 5,
    bytesAfter: 5,
    diff: '--- a/src/renderer/src/demo.ts\n+++ b/src/renderer/src/demo.ts\n@@ -1 +1 @@\n-old\n+new',
    oldText: 'old',
    newText: 'new',
    replaceAll: false,
    ...overrides
  })

  it('推断 diff 操作类型', () => {
    expect(inferDiffOperationType(createItem())).toBe('modify')
    expect(
      inferDiffOperationType(
        createItem({
          bytesBefore: 0,
          bytesAfter: 12,
          diff: '--- /dev/null\n+++ b/src/renderer/src/new.ts\n@@ -0,0 +1 @@\n+new'
        })
      )
    ).toBe('create')
    expect(
      inferDiffOperationType(
        createItem({
          bytesBefore: 12,
          bytesAfter: 0,
          diff: '--- a/src/renderer/src/old.ts\n+++ /dev/null\n@@ -1 +0,0 @@\n-old'
        })
      )
    ).toBe('delete')
    expect(inferDiffOperationType(createItem({ diff: '--- a/a\n+++ b/a\n@@ -1 +1 @@' }))).toBe(
      'inspect'
    )
  })

  it('识别高风险路径', () => {
    expect(detectDiffRisk('.env').level).toBe('high')
    expect(detectDiffRisk('package.json').reasons).toContain('依赖清单')
    expect(detectDiffRisk('pnpm-lock.yaml').reasons).toContain('锁文件')
    expect(detectDiffRisk('electron.vite.config.ts').reasons).toContain('配置文件')
    expect(detectDiffRisk('src/main/index.ts').reasons).toContain('Electron 主进程')
    expect(detectDiffRisk('src/preload/index.ts').reasons).toContain('Electron preload')
    expect(detectDiffRisk('src/renderer/src/App.vue').level).toBe('low')
  })

  it('聚合工作台统计', () => {
    const items = [
      createItem({ id: 'pending', path: 'src/renderer/src/a.ts' }),
      createItem({
        id: 'applied',
        path: 'src/main/index.ts',
        bytesBefore: 0,
        bytesAfter: 8,
        diff: '--- /dev/null\n+++ b/src/main/index.ts\n@@ -0,0 +1 @@\n+new'
      }),
      createItem({
        id: 'failed',
        path: 'src/renderer/src/old.ts',
        bytesBefore: 8,
        bytesAfter: 0,
        diff: '--- a/src/renderer/src/old.ts\n+++ /dev/null\n@@ -1 +0,0 @@\n-old'
      })
    ]

    const summary = summarizeDiffWorkbench(items, (item) => {
      if (item.id === 'applied') return 'applied'
      if (item.id === 'failed') return 'failed'
      return 'pending'
    })

    expect(summary).toMatchObject({
      totalFiles: 3,
      createCount: 1,
      modifyCount: 1,
      deleteCount: 1,
      pendingCount: 1,
      appliedCount: 1,
      failedCount: 1,
      highRiskCount: 1
    })
  })

  it('同一文件多个 diff 时文件数去重但状态按队列项统计', () => {
    const items = [
      createItem({ id: 'first', path: 'src/renderer/src/a.ts' }),
      createItem({ id: 'second', path: './src/renderer/src/a.ts' })
    ]

    const summary = summarizeDiffWorkbench(items, (item) =>
      item.id === 'second' ? 'failed' : 'pending'
    )

    expect(summary).toMatchObject({
      totalFiles: 1,
      modifyCount: 2,
      pendingCount: 1,
      failedCount: 1
    })
  })

  it('根据路径推断验证建议', () => {
    const suggestions = inferVerificationSuggestions([
      createItem({ path: 'src/renderer/src/components/demo.vue' }),
      createItem({ path: 'src/preload/index.ts' }),
      createItem({ path: 'src/renderer/src/components/demo.test.ts' })
    ])

    expect(suggestions.map((item) => item.command)).toEqual([
      'pnpm run typecheck:web',
      'pnpm run typecheck:node',
      'pnpm exec vitest run src/renderer/src/components/demo.test.ts'
    ])
  })
})
