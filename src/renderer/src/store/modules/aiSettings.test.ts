import { describe, expect, it } from 'vitest'
import {
  type AiExecutionMode,
  isPlanModeSelection,
  normalizeToolPermissionMode,
  resolveToolPermissionSelection
} from './aiSettings'

describe('AI 设置权限模式', () => {
  it('兼容旧权限值并迁移到当前模式', () => {
    expect(normalizeToolPermissionMode('readonly')).toBe('ask')
    expect(normalizeToolPermissionMode('workspace')).toBe('ask')
    expect(normalizeToolPermissionMode('allow')).toBe('autonomous')
    expect(normalizeToolPermissionMode('deny')).toBe('off')
  })

  it('保留当前权限值', () => {
    expect(normalizeToolPermissionMode('off')).toBe('off')
    expect(normalizeToolPermissionMode('plan')).toBe('ask')
    expect(normalizeToolPermissionMode('ask')).toBe('ask')
    expect(normalizeToolPermissionMode('autonomous')).toBe('autonomous')
  })

  it('将计划模式从权限模式中独立出来', () => {
    expect(isPlanModeSelection('plan')).toBe(true)
    expect(isPlanModeSelection('readonly')).toBe(true)
    expect(isPlanModeSelection('ask')).toBe(false)
    expect(resolveToolPermissionSelection(true, 'ask')).toBe('plan')
    expect(resolveToolPermissionSelection(false, 'autonomous')).toBe('autonomous')
  })

  it('声明聊天和智能体两种执行模式', () => {
    const modes: AiExecutionMode[] = ['chat', 'agent']

    expect(modes).toEqual(['chat', 'agent'])
  })
})
