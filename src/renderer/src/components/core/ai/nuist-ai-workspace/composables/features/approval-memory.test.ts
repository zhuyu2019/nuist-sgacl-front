import { describe, expect, it } from 'vitest'
import {
  buildApprovalRule,
  isApprovalRemembered,
  rememberApproval,
  shouldRememberApproval
} from './approval-memory'

describe('approval-memory 通用权限规则', () => {
  it('按工具名和 subject 生成 Reasonix 风格规则', () => {
    expect(buildApprovalRule({ name: 'write_file', args: { path: 'src/main.ts' } })).toBe(
      'write_file(src/main.ts)'
    )
    expect(buildApprovalRule({ name: 'bash', args: { command: 'git status --short' } })).toBe(
      'bash(git status --short)'
    )
    expect(buildApprovalRule({ name: 'bash', args: { command: 'git status\n--short' } })).toBe(
      'bash(git status --short)'
    )
    expect(buildApprovalRule({ name: 'remember', args: {} })).toBe('remember')
  })

  it('只允许非只读、非高风险审批被记住', () => {
    expect(
      shouldRememberApproval({ name: 'write_file', args: { path: 'a.txt' }, risk: 'write' })
    ).toBe(true)
    expect(
      shouldRememberApproval({
        name: 'read_file',
        args: { path: 'a.txt' },
        readOnly: true
      })
    ).toBe(false)
    expect(
      shouldRememberApproval({
        name: 'delete_symbol',
        args: { path: 'a.ts' },
        risk: 'high'
      })
    ).toBe(false)
  })

  it('session 记忆仍复用通用规则 key', () => {
    const memory = new Set<string>()
    const approval = { name: 'grep', args: { pattern: 'TODO' } }
    expect(isApprovalRemembered(approval, memory)).toBe(false)
    rememberApproval(approval, memory)
    expect(isApprovalRemembered(approval, memory)).toBe(true)
    expect(Array.from(memory)).toEqual(['grep(TODO)'])
  })
})
