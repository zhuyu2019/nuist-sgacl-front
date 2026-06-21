import { describe, expect, it } from 'vitest'
import { buildChatSidebarGroups, getWorkspaceName } from './chat-sidebar-groups'

describe('AI 工作区侧栏分组', () => {
  it('从工作区历史生成项目分组并标记当前项目', () => {
    const groups = buildChatSidebarGroups(
      [
        { id: 'conv-1', title: '你好' },
        {
          id: 'conv-2',
          title: '探索项目',
          workspace: 'E:\\project\\nuist-sgacl'
        }
      ],
      ['E:/project/nuist-sgacl', 'E:\\project\\nuist-sgacl', 'E:/project/nuist-sgacl-qt', ''],
      'E:/project/nuist-sgacl'
    )

    expect(groups.projects).toHaveLength(2)
    expect(groups.projects[0]).toMatchObject({
      id: 'e:/project/nuist-sgacl',
      name: 'nuist-sgacl',
      path: 'E:/project/nuist-sgacl',
      active: true
    })
    expect(groups.projects[0].conversations).toEqual([
      {
        id: 'conv-2',
        title: '探索项目',
        workspace: 'E:/project/nuist-sgacl'
      }
    ])
    expect(groups.projects[1]).toMatchObject({
      id: 'e:/project/nuist-sgacl-qt',
      name: 'nuist-sgacl-qt',
      path: 'E:/project/nuist-sgacl-qt',
      active: false
    })
    expect(groups.conversations).toHaveLength(1)
  })

  it('解析 Windows 和 POSIX 项目名', () => {
    expect(getWorkspaceName('E:\\project\\nuist-sgacl')).toBe('nuist-sgacl')
    expect(getWorkspaceName('/Users/demo/work/nuist-sgacl-qt/')).toBe('nuist-sgacl-qt')
    expect(getWorkspaceName('')).toBe('未命名项目')
  })
})
