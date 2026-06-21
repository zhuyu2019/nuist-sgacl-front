export const normalizeWorkspacePath = (path: string): string =>
  String(path || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/\/+$/, '')

export const getWorkspaceKey = (path: string): string => normalizeWorkspacePath(path).toLowerCase()

export const getWorkspaceName = (path: string): string => {
  const normalized = normalizeWorkspacePath(path)
  return normalized.split('/').filter(Boolean).pop() || normalized || '未命名项目'
}
