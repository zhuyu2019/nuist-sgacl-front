import { describe, expect, it } from 'vitest'
import {
  getActiveToolPermissionMeta,
  buildToolPermissionPrompt,
  getToolPermissionBlockedMessage,
  getToolPermissionHint,
  getToolPermissionMeta,
  getToolPermissionOptions,
  getToolPermissionReadonlyHint
} from './tool-permission'

describe('tool-permission', () => {
  it('返回稳定的权限选项顺序和 Reasonix 对应标签', () => {
    const options = getToolPermissionOptions()

    expect(options.map((item) => item.value)).toEqual(['plan', 'ask', 'autonomous', 'off'])
    expect(getToolPermissionMeta('autonomous')).toMatchObject({
      label: '允许',
      reasonixMode: 'allow'
    })
    expect(getToolPermissionMeta('off')).toMatchObject({
      label: '禁止',
      reasonixMode: 'deny'
    })
    expect(getActiveToolPermissionMeta(true, 'ask')).toMatchObject({
      value: 'plan',
      reasonixMode: 'plan'
    })
  })

  it('为 Diff 面板提供只读和阻断提示', () => {
    expect(getToolPermissionReadonlyHint(true, 'ask')).toContain('不会写入文件')
    expect(getToolPermissionBlockedMessage(false, 'off')).toContain('不能应用 Diff')
    expect(getToolPermissionHint(false, 'ask')).toContain('Reasonix 的 ask')
  })

  it('构建权限提示词时明确精确替换语义', () => {
    expect(buildToolPermissionPrompt(false, 'ask')).toContain('精确文本替换')
    expect(buildToolPermissionPrompt(false, 'autonomous')).toContain('低风险写入')
    expect(buildToolPermissionPrompt(true, 'ask')).toContain('不能直接写入')
  })
})
