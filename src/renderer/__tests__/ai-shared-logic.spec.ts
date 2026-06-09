import { describe, expect, it } from 'vitest'
import {
  buildAiContentFromAnswerSegments,
  createAiAnswerSegmentHelpers
} from '../src/components/core/ai/nuist-ai-workspace/composables/infra/answer-segments'
import {
  isPlaceholderAssistantContent,
  isPseudoToolCallContent
} from '../src/components/core/ai/nuist-ai-workspace/composables/infra/assistant-content'
import {
  cleanAiConversationTitleText,
  generateAiConversationTitle,
  isDefaultAiConversationTitle
} from '../src/components/core/ai/nuist-ai-workspace/composables/infra/conversation-title'

describe('AI 共享标题逻辑', () => {
  it('清理提示词前缀和 Markdown 噪声后生成标题', () => {
    expect(
      cleanAiConversationTitleText('请帮我总结 [论文](https://example.com/paper) 的创新点')
    ).toBe('论文 的创新点')
    expect(generateAiConversationTitle('麻烦你，解释一下 RAG 混合检索流程')).toBe(
      '解释一下 RAG 混合检索流程'
    )
  })

  it('识别默认会话标题并按字符数裁剪长标题', () => {
    expect(isDefaultAiConversationTitle('新会话')).toBe(true)
    expect(isDefaultAiConversationTitle('PDF 阅读总结')).toBe(false)
    expect(generateAiConversationTitle('请帮我分析一个非常非常非常非常非常长的问题标题')).toBe(
      '一个非常非常非常非常非常长的问题标题'
    )
    expect(
      generateAiConversationTitle('请帮我分析一个需要重点处理的非常非常非常长的问题标题')
    ).toBe('一个需要重点处理的非常非常非常长的问...')
  })
})

describe('AI 共享正文过滤逻辑', () => {
  it('识别占位回复和伪工具调用内容', () => {
    expect(isPlaceholderAssistantContent('模型本轮只返回了思考内容，未可发送正文')).toBe(true)
    expect(isPseudoToolCallContent('DSML | tool_calls: run_skill')).toBe(true)
    expect(isPlaceholderAssistantContent('这是正常的助手回复')).toBe(false)
  })
})

describe('AI 共享回答段逻辑', () => {
  it('连续文本复用当前回答段，工具调用后强制开启新段', () => {
    let forceNew = false
    const message: any = {
      content: '',
      segments: []
    }
    const helpers = createAiAnswerSegmentHelpers({
      forceNew: () => forceNew,
      consumeForceNew: () => {
        forceNew = false
      }
    })

    helpers.appendAnswerChunk(message, '第一段')
    helpers.appendAnswerChunk(message, '继续')
    forceNew = true
    helpers.appendAnswerChunk(message, '第二段')

    expect(message.segments).toHaveLength(2)
    expect(message.segments[0]).toMatchObject({
      type: 'answer',
      label: '回复',
      content: '第一段继续'
    })
    expect(message.segments[1]).toMatchObject({
      type: 'answer',
      label: '继续回复',
      content: '第二段'
    })
    expect(forceNew).toBe(false)
    expect(helpers.buildContentFromAnswerSegments(message)).toBe('第一段继续\n\n第二段')
  })

  it('嵌入助手可丢弃误入正文的伪工具调用段', () => {
    const message: any = {
      content: '正常回复',
      segments: [{ type: 'answer', content: '正常回复' }]
    }
    const result = createAiAnswerSegmentHelpers({
      shouldDropNextContent: isPseudoToolCallContent,
      isIgnoredContent: isPseudoToolCallContent,
      dropAnswerSegmentsOnBlocked: true
    }).appendAnswerChunk(message, '\n<tool_call name="run_skill">')

    expect(result).toEqual({ appended: false, blocked: true })
    expect(message.content).toBe('')
    expect(message.segments).toEqual([])
    expect(buildAiContentFromAnswerSegments(message)).toBe('')
  })
})
