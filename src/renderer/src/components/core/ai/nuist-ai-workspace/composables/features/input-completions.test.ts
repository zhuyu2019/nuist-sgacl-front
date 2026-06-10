import { describe, expect, it } from 'vitest'
import {
  applyCompletion,
  filterCompletionItems,
  getBuiltinSlashCompletionItems,
  getCompletionTrigger,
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

  it('内置 slash commands 包含 Controller 管理命令', () => {
    expect(getBuiltinSlashCompletionItems().map((item) => item.title)).toEqual(
      expect.arrayContaining(['/compact', '/branch', '/approve-plan', '/reject-plan'])
    )
  })
})
