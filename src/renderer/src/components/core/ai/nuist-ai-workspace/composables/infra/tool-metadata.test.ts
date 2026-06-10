import { describe, expect, it } from 'vitest'
import {
  LOCAL_SUBAGENT_TOOL_NAMES,
  LOCAL_TOOL_CATEGORY_MAP,
  LOCAL_TOOL_ICON_MAP,
  isTaskToolName
} from './tool-metadata'

describe('AI 工具元数据', () => {
  it('把 Reasonix 风格专用工具识别为 task 类子 Agent', () => {
    expect(LOCAL_SUBAGENT_TOOL_NAMES).toEqual([
      'task',
      'explore',
      'research',
      'review',
      'security_review'
    ])

    for (const name of LOCAL_SUBAGENT_TOOL_NAMES) {
      expect(isTaskToolName(name)).toBe(true)
      expect(LOCAL_TOOL_CATEGORY_MAP[name]).toBe('agent')
      expect(LOCAL_TOOL_ICON_MAP[name]).toBeTruthy()
    }

    expect(isTaskToolName('run_skill')).toBe(false)
    expect(isTaskToolName('bash')).toBe(false)
  })
})
