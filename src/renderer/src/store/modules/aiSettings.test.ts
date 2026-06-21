import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  type AiExecutionMode,
  isPlanModeSelection,
  normalizeToolPermissionMode,
  resolveToolPermissionSelection,
  useAiSettingsStore
} from './aiSettings'

beforeEach(() => {
  setActivePinia(createPinia())
})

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

describe('AI 工作区项目历史', () => {
  it('设置当前工作区不改变项目历史顺序', () => {
    const store = useAiSettingsStore()

    store.addAgentWorkspaceHistory('E:/project/alpha')
    store.addAgentWorkspaceHistory('E:/project/beta')
    store.setAgentWorkspace('E:/project/alpha')

    expect(store.agentWorkspace).toBe('E:/project/alpha')
    expect(store.agentWorkspaceHistory).toEqual(['E:/project/beta', 'E:/project/alpha'])
  })

  it('显式置顶项目才会移动历史顺序', () => {
    const store = useAiSettingsStore()

    store.addAgentWorkspaceHistory('E:/project/alpha')
    store.addAgentWorkspaceHistory('E:/project/beta')
    store.pinAgentWorkspaceHistory('E:/project/alpha')

    expect(store.agentWorkspaceHistory).toEqual(['E:/project/alpha', 'E:/project/beta'])
  })

  it('删除项目历史时同步清空当前工作区', () => {
    const store = useAiSettingsStore()

    store.addAgentWorkspaceHistory('E:/project/alpha')
    store.setAgentWorkspace('E:\\project\\alpha')
    store.removeAgentWorkspaceHistory('E:/project/alpha')

    expect(store.agentWorkspace).toBe('')
    expect(store.agentWorkspaceHistory).toEqual([])
  })
})
