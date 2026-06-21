import {
  getWorkspaceKey,
  getWorkspaceName,
  normalizeWorkspacePath
} from '../../composables/infra/workspace-path'

export interface ChatSidebarConversation {
  id: string
  title?: string
  createdAt?: string
  updatedAt?: string
  mode?: string
  workspace?: string
  workspaceName?: string
  [key: string]: unknown
}

export interface ChatSidebarProject {
  id: string
  name: string
  path: string
  active: boolean
  conversations: ChatSidebarConversation[]
}

export interface ChatSidebarGroups {
  projects: ChatSidebarProject[]
  conversations: ChatSidebarConversation[]
}

export function buildChatSidebarGroups(
  conversations: ChatSidebarConversation[],
  workspaceHistory: string[],
  activeWorkspace = ''
): ChatSidebarGroups {
  const projectMap = new Map<string, ChatSidebarProject>()
  const activeWorkspaceKey = getWorkspaceKey(activeWorkspace)
  const looseConversations: ChatSidebarConversation[] = []

  const ensureProject = (path: string, name?: string): ChatSidebarProject | null => {
    const normalizedPath = normalizeWorkspacePath(path)
    if (!normalizedPath) return null
    const key = getWorkspaceKey(normalizedPath)
    const current = projectMap.get(key)
    if (current) {
      if (!current.name && name) current.name = name
      return current
    }

    const project: ChatSidebarProject = {
      id: key,
      name: String(name || '').trim() || getWorkspaceName(normalizedPath),
      path: normalizedPath,
      active: key === activeWorkspaceKey,
      conversations: []
    }
    projectMap.set(key, project)
    return project
  }

  for (const path of workspaceHistory || []) {
    ensureProject(path)
  }

  for (const conversation of Array.isArray(conversations) ? conversations : []) {
    const workspace = normalizeWorkspacePath(String(conversation.workspace || ''))
    if (workspace) {
      ensureProject(workspace, conversation.workspaceName)?.conversations.push({
        ...conversation,
        workspace
      })
      continue
    }
    looseConversations.push(conversation)
  }

  return {
    projects: Array.from(projectMap.values()),
    conversations: looseConversations
  }
}

export { getWorkspaceName, normalizeWorkspacePath }
