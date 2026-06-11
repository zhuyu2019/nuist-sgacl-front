import { describe, expect, it } from 'vitest'
import { getTaskAutoSelectionPanel } from './task-auto-selection'
import type { ToolCallEventItem } from './message-events'

const createTool = (
  result: unknown,
  name = 'task',
  args: unknown = {}
): ToolCallEventItem => ({
  id: 'call-task',
  name,
  arguments: args as Record<string, any>,
  result: typeof result === 'string' ? result : JSON.stringify(result),
  status: 'done'
})

describe('task 自动选择失败展示数据', () => {
  it('解析 P4S 多意图冲突结果并保留候选解释和显式调用建议', () => {
    const prompt = '请调查当前改动并审查潜在风险。'
    const suggestedTask = `task({ subagent_type: "explore", prompt: ${JSON.stringify(prompt)} })`
    const panel = getTaskAutoSelectionPanel(
      createTool({
        ok: false,
        requiresSelection: true,
        failureType: 'intent_conflict',
        conflictIntents: ['explore', 'review'],
        message: '自动选择检测到多个意图。',
        guidance: '请从候选中选择一个子 Agent。',
        candidates: [
          {
            name: 'explore',
            title: '代码探索',
            description: '定位调用链',
            score: 8,
            confidence: 'medium',
            reason: '命中意图词:调查',
            tags: ['trace'],
            suggestedTask
          }
        ],
        summary: '自动选择检测到多个意图，请显式指定 subagent_type。'
      })
    )

    expect(panel?.failureType).toBe('intent_conflict')
    expect(panel?.failureLabel).toBe('意图冲突')
    expect(panel?.conflictIntents).toEqual(['explore', 'review'])
    expect(panel?.candidates[0]).toMatchObject({
      name: 'explore',
      score: 8,
      reason: '命中意图词:调查',
      suggestedTask
    })
    expect(panel?.candidates[0].suggestedTask).toContain(JSON.stringify(prompt))
    expect(panel?.candidates[0].suggestedTask).not.toContain('请在这里填写子任务说明')
  })

  it('无候选时返回 no_candidate 面板且候选为空', () => {
    const panel = getTaskAutoSelectionPanel(
      createTool({
        ok: false,
        requiresSelection: true,
        failureType: 'no_candidate',
        guidance: '请补充更具体的任务说明。',
        candidates: []
      })
    )

    expect(panel?.failureType).toBe('no_candidate')
    expect(panel?.failureLabel).toBe('无明确候选')
    expect(panel?.candidates).toEqual([])
  })

  it('旧 payload 缺少 suggestedTask 时基于 tool arguments prompt 生成复制建议', () => {
    const prompt = '请审查当前改动的风险和测试缺口。'
    const panel = getTaskAutoSelectionPanel(
      createTool(
        {
          ok: false,
          requiresSelection: true,
          failureType: 'ambiguous_candidates',
          candidates: [
            {
              name: 'review',
              title: '代码审查',
              score: 5,
              reason: '命中意图词:review'
            }
          ]
        },
        'task',
        { prompt }
      )
    )

    expect(panel?.candidates[0].suggestedTask).toBe(
      `task({ subagent_type: "review", prompt: ${JSON.stringify(prompt)} })`
    )
    expect(panel?.candidates[0].suggestedTask).not.toContain('请在这里填写子任务说明')
  })

  it('旧 payload 使用 task 参数别名时仍生成复制建议', () => {
    const prompt = '请调研外部资料并整理参考链接。'
    const panel = getTaskAutoSelectionPanel(
      createTool(
        {
          ok: false,
          requiresSelection: true,
          failureType: 'ambiguous_candidates',
          candidates: [
            {
              name: 'research',
              title: '资料调研',
              score: 6,
              reason: '命中意图词:调研'
            }
          ]
        },
        'task',
        { subagent_prompt: prompt }
      )
    )

    expect(panel?.candidates[0].suggestedTask).toBe(
      `task({ subagent_type: "research", prompt: ${JSON.stringify(prompt)} })`
    )
  })

  it('旧 payload 使用候选名称别名时仍保留候选并生成复制建议', () => {
    const prompt = '请审查这次变更的回归风险和缺失测试。'
    const panel = getTaskAutoSelectionPanel(
      createTool(
        {
          ok: false,
          requiresSelection: true,
          failureType: 'ambiguous_candidates',
          candidates: [
            {
              name: '   ',
              agent_type: 'review',
              score: 7,
              reason: '命中意图词:审查'
            }
          ]
        },
        'task',
        { subagent_prompt: prompt }
      )
    )

    expect(panel?.candidates[0]).toMatchObject({
      name: 'review',
      title: 'review',
      reason: '命中意图词:审查'
    })
    expect(panel?.candidates[0].suggestedTask).toBe(
      `task({ subagent_type: "review", prompt: ${JSON.stringify(prompt)} })`
    )
  })

  it('旧 events payload 使用 JSON 字符串 arguments 时仍生成复制建议', () => {
    const prompt = '请调研这个路由问题并整理修复建议。'
    const panel = getTaskAutoSelectionPanel(
      createTool(
        {
          ok: false,
          requiresSelection: true,
          failureType: 'ambiguous_candidates',
          candidates: [
            {
              agent_type: 'research',
              score: 6,
              reason: '命中意图词:调研'
            }
          ]
        },
        'task',
        JSON.stringify({ subagent_prompt: prompt })
      )
    )

    expect(panel?.candidates[0]).toMatchObject({
      name: 'research',
      title: 'research'
    })
    expect(panel?.candidates[0].suggestedTask).toBe(
      `task({ subagent_type: "research", prompt: ${JSON.stringify(prompt)} })`
    )
  })

  it('旧 payload 使用 suggested_task 字段时优先保留已有复制建议', () => {
    const fallbackPrompt = '请审查当前变更。'
    const legacySuggestedTask =
      'task({ subagent_type: "legacy_review", prompt: "使用旧 payload 中的精确建议" })'
    const panel = getTaskAutoSelectionPanel(
      createTool(
        {
          ok: false,
          requiresSelection: true,
          failureType: 'ambiguous_candidates',
          candidates: [
            {
              name: 'review',
              score: 7,
              reason: '命中意图词:审查',
              suggested_task: legacySuggestedTask
            }
          ]
        },
        'task',
        { prompt: fallbackPrompt }
      )
    )

    expect(panel?.candidates[0].suggestedTask).toBe(legacySuggestedTask)
    expect(panel?.candidates[0].suggestedTask).not.toContain(JSON.stringify(fallbackPrompt))
  })

  it('旧 payload 使用 requires_selection 字段时仍识别自动选择失败面板', () => {
    const prompt = '请审查这个入口兼容问题。'
    const panel = getTaskAutoSelectionPanel(
      createTool(
        {
          ok: false,
          requires_selection: true,
          failureType: 'ambiguous_candidates',
          candidates: [
            {
              name: 'review',
              score: 7,
              reason: '命中意图词:审查'
            }
          ]
        },
        'task',
        { prompt }
      )
    )

    expect(panel?.failureType).toBe('ambiguous_candidates')
    expect(panel?.candidates[0]).toMatchObject({
      name: 'review',
      reason: '命中意图词:审查'
    })
    expect(panel?.candidates[0].suggestedTask).toBe(
      `task({ subagent_type: "review", prompt: ${JSON.stringify(prompt)} })`
    )
  })

  it('requires_selection 为字符串时不会误识别普通结果', () => {
    expect(
      getTaskAutoSelectionPanel(
        createTool({
          ok: false,
          requires_selection: 'true',
          candidates: [
            {
              name: 'review'
            }
          ]
        })
      )
    ).toBeNull()
  })

  it('旧 payload 使用失败类型和冲突意图别名时仍保留结构化信息', () => {
    const panel = getTaskAutoSelectionPanel(
      createTool({
        ok: false,
        requires_selection: true,
        failure_type: 'intent_conflict',
        conflict_intents: ['explore', 'review'],
        candidates: [
          {
            name: 'explore',
            score: 8,
            reason: '命中意图词:调查'
          },
          {
            name: 'review',
            score: 7,
            reason: '命中意图词:审查'
          }
        ]
      })
    )

    expect(panel?.failureType).toBe('intent_conflict')
    expect(panel?.failureLabel).toBe('意图冲突')
    expect(panel?.conflictIntents).toEqual(['explore', 'review'])
    expect(panel?.candidates.map((candidate) => candidate.name)).toEqual(['explore', 'review'])
  })

  it('旧 payload 使用说明字段别名时仍保留失败说明和指导', () => {
    const panel = getTaskAutoSelectionPanel(
      createTool({
        ok: false,
        requires_selection: true,
        failure_type: 'no_candidate',
        error_message: '旧 payload 的失败说明',
        guidance_text: '请补充更明确的子任务目标。',
        summary_text: '没有找到明确候选。',
        candidates: []
      })
    )

    expect(panel?.failureType).toBe('no_candidate')
    expect(panel?.message).toBe('旧 payload 的失败说明')
    expect(panel?.guidance).toBe('请补充更明确的子任务目标。')
    expect(panel?.summary).toBe('没有找到明确候选。')
  })

  it('普通 task 成功结果和非 task 工具不会误识别', () => {
    expect(
      getTaskAutoSelectionPanel(
        createTool({
          ok: true,
          answer: '完成'
        })
      )
    ).toBeNull()
    expect(
      getTaskAutoSelectionPanel(
        createTool(
          {
            ok: false,
            requiresSelection: true
          },
          'read_file'
        )
      )
    ).toBeNull()
  })
})
