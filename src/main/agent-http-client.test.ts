import { afterEach, describe, expect, it, vi } from 'vitest'
import { AgentHttpError, buildAgentHeaders, requestAgentJson } from './agent-http-client'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
  vi.restoreAllMocks()
})

describe('agent-http-client', () => {
  it('会把 token 注入 Authorization header', () => {
    const headers = buildAgentHeaders({ accept: 'application/json' }, 'test-token')

    expect(headers.get('authorization')).toBe('Bearer test-token')
    expect(headers.get('accept')).toBe('application/json')
  })

  it('401 错误会转成可读认证提示', async () => {
    globalThis.fetch = vi.fn(async () => {
      return new Response(JSON.stringify({ code: 401, msg: 'bad token' }), {
        status: 401,
        headers: { 'content-type': 'application/json' }
      })
    }) as any

    await expect(requestAgentJson('http://agent.local', '/tools')).rejects.toMatchObject({
      name: 'AgentHttpError',
      status: 401,
      message: 'Agent 认证失败，请检查本地 Agent token 配置'
    } satisfies Partial<AgentHttpError>)
  })

  it('429 错误会转成可读限流提示', async () => {
    globalThis.fetch = vi.fn(async () => {
      return new Response(JSON.stringify({ code: 429, msg: 'too many requests' }), {
        status: 429,
        headers: { 'content-type': 'application/json' }
      })
    }) as any

    await expect(requestAgentJson('http://agent.local', '/runs')).rejects.toMatchObject({
      name: 'AgentHttpError',
      status: 429,
      message: 'Agent 请求过于频繁，请稍后再试'
    } satisfies Partial<AgentHttpError>)
  })
})
