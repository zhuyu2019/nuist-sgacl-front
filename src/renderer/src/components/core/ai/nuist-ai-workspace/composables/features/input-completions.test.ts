import { describe, expect, it } from 'vitest'
import {
  applyCompletion,
  buildAgentCompletionMeta,
  buildAgentTaskInsert,
  clearAgentCompletionCache,
  filterCompletionItems,
  getBuiltinSlashCompletionItems,
  getCompletionTrigger,
  loadAgentCompletionItemsForTest,
  toAgentCompletionItems,
  type InputCompletionItem
} from './input-completions'

describe('input-completions', () => {
  it('识别光标前的 slash token', () => {
    const text = '/review staged'
    const trigger = getCompletionTrigger(text, '/rev'.length)

    expect(trigger).toEqual({
      type: '/',
      start: 0,
      end: 4,
      token: '/rev',
      query: 'rev'
    })
  })

  it('识别句中 @ 路径 token', () => {
    const text = '请总结 @src/main'
    const trigger = getCompletionTrigger(text, text.length)

    expect(trigger?.type).toBe('@')
    expect(trigger?.query).toBe('src/main')
    expect(trigger?.start).toBe('请总结 '.length)
  })

  it('过滤候选时优先返回前缀匹配', () => {
    const items: InputCompletionItem[] = [
      { key: 'a', kind: 'slash', title: '/research', insertText: '/research ' },
      { key: 'b', kind: 'slash', title: '/review', insertText: '/review ' },
      { key: 'c', kind: 'slash', title: '/git:commit', insertText: '/git:commit ' }
    ]

    expect(filterCompletionItems(items, 'rev').map((item) => item.title)).toEqual(['/review'])
  })

  it('应用文件候选时替换当前 token 并补空格', () => {
    const text = '请读 @src/ma 后继续'
    const trigger = getCompletionTrigger(text, '请读 @src/ma'.length)
    const result = applyCompletion(text, '请读 @src/ma'.length, trigger!, {
      key: 'file:src/main.ts',
      kind: 'file',
      title: '@src/main.ts',
      insertText: '@src/main.ts '
    })

    expect(result.text).toBe('请读 @src/main.ts  后继续')
    expect(result.caret).toBe('请读 @src/main.ts '.length)
  })

  it('应用目录候选时保留继续导航的尾随斜杠', () => {
    const text = '@sr'
    const trigger = getCompletionTrigger(text, text.length)
    const result = applyCompletion(text, text.length, trigger!, {
      key: 'dir:src/',
      kind: 'dir',
      title: '@src/',
      insertText: '@src/'
    })

    expect(result.text).toBe('@src/')
    expect(result.caret).toBe('@src/'.length)
  })

  it('把可用 subagent 转换为 @agent completion', () => {
    const items = toAgentCompletionItems([
      {
        name: 'review',
        title: '代码审查',
        description: '审查代码 diff',
        mode: 'subagent',
        enabled: true,
        hidden: false,
        scope: 'builtin'
      },
      {
        name: 'build',
        mode: 'primary',
        enabled: true,
        hidden: false
      },
      {
        name: 'secret',
        mode: 'subagent',
        enabled: true,
        hidden: true
      }
    ])

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      key: 'agent:review',
      kind: 'agent',
      title: '@review',
      description: '审查代码 diff',
      meta: '内置'
    })
    expect(items[0].insertText).toContain('"subagent_type": "review"')
  })

  it('agent completion meta 展示来源和标签', () => {
    expect(
      buildAgentCompletionMeta({
        name: 'docs_writer',
        scope: 'workspace',
        tags: ['docs', 'write', 'docs']
      })
    ).toBe('项目 · docs · write')
    expect(buildAgentCompletionMeta({ name: 'user_review', scope: 'user' })).toBe('用户')
    expect(buildAgentCompletionMeta({ name: 'project_review', scope: 'project' })).toBe('项目')
    expect(buildAgentCompletionMeta({ name: 'plain' })).toBe('子 Agent')
  })

  it('应用 agent 候选时插入 task 指令并把光标放到 prompt 占位文本', () => {
    const text = '@rev'
    const trigger = getCompletionTrigger(text, text.length)
    const { insertText, caretOffset } = buildAgentTaskInsert('review')
    const result = applyCompletion(text, text.length, trigger!, {
      key: 'agent:review',
      kind: 'agent',
      title: '@review',
      insertText,
      caretOffset
    })

    expect(result.text).toContain('请调用 task 工具委派给 @review 子 Agent')
    expect(result.text).toContain('"subagent_type": "review"')
    expect(result.text.slice(result.caret).startsWith('请在这里填写要委派给子 Agent 的任务说明')).toBe(true)
  })

  it('生成 agent task 指令时由 JSON.stringify 处理特殊名称转义', () => {
    const { insertText, caretOffset } = buildAgentTaskInsert('review"deep\\scan')

    expect(insertText).toContain('请调用 task 工具委派给 @review"deep\\scan 子 Agent')
    expect(insertText).toContain('"subagent_type": "review\\"deep\\\\scan"')
    expect(caretOffset).toBeGreaterThan(0)
  })

  it('在短 TTL 内复用同一工作区的 agent completion 缓存', async () => {
    clearAgentCompletionCache()
    let calls = 0
    const loader = async () => {
      calls += 1
      return [{ name: 'review', mode: 'subagent' as const }]
    }

    const first = await loadAgentCompletionItemsForTest('E:/demo', loader, 1_000)
    const second = await loadAgentCompletionItemsForTest('E:/demo', loader, 20_000)

    expect(first.map((item) => item.title)).toEqual(['@review'])
    expect(second.map((item) => item.title)).toEqual(['@review'])
    expect(calls).toBe(1)
  })

  it('agent completion 缓存过期后重新读取定义', async () => {
    clearAgentCompletionCache()
    let calls = 0
    const loader = async () => {
      calls += 1
      return [{ name: calls === 1 ? 'review' : 'security_review', mode: 'subagent' as const }]
    }

    const first = await loadAgentCompletionItemsForTest('E:/demo', loader, 1_000)
    const second = await loadAgentCompletionItemsForTest('E:/demo', loader, 40_001)

    expect(first.map((item) => item.title)).toEqual(['@review'])
    expect(second.map((item) => item.title)).toEqual(['@security_review'])
    expect(calls).toBe(2)
  })

  it('agent completion 读取失败时短期返回 stale 候选', async () => {
    clearAgentCompletionCache()
    await loadAgentCompletionItemsForTest(
      'E:/demo',
      async () => [{ name: 'review', mode: 'subagent' as const }],
      1_000
    )

    const fallback = await loadAgentCompletionItemsForTest(
      'E:/demo',
      async () => {
        throw new Error('agent service offline')
      },
      40_001
    )

    expect(fallback.map((item) => item.title)).toEqual(['@review'])
    expect(fallback[0].meta).toBe('子 Agent · 离线缓存')
  })

  it('agent completion stale 候选不会重复追加离线缓存标记', async () => {
    clearAgentCompletionCache()
    await loadAgentCompletionItemsForTest(
      'E:/demo',
      async () => [{ name: 'review', mode: 'subagent' as const, scope: 'user' }],
      1_000
    )

    await loadAgentCompletionItemsForTest(
      'E:/demo',
      async () => {
        throw new Error('agent service offline')
      },
      40_001
    )
    const fallback = await loadAgentCompletionItemsForTest(
      'E:/demo',
      async () => {
        throw new Error('agent service offline')
      },
      40_002
    )

    expect(fallback[0].meta).toBe('用户 · 离线缓存')
  })

  it('清理 agent completion 缓存后强制重新读取', async () => {
    clearAgentCompletionCache()
    let calls = 0
    const loader = async () => {
      calls += 1
      return [{ name: calls === 1 ? 'review' : 'research', mode: 'subagent' as const }]
    }

    await loadAgentCompletionItemsForTest('E:/demo', loader, 1_000)
    clearAgentCompletionCache('E:/demo')
    const fresh = await loadAgentCompletionItemsForTest('E:/demo', loader, 2_000)

    expect(fresh.map((item) => item.title)).toEqual(['@research'])
    expect(calls).toBe(2)
  })

  it('内置 slash commands 包含 Controller 管理命令', () => {
    expect(getBuiltinSlashCompletionItems().map((item) => item.title)).toEqual(
      expect.arrayContaining(['/compact', '/branch', '/approve-plan', '/reject-plan'])
    )
  })
})
