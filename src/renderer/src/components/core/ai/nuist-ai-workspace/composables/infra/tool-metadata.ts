export const LOCAL_TOOL_ICON_MAP: Record<string, string> = {
  file_stat: 'file-search',
  ls: 'folder-open',
  file_search: 'search',
  project_tree: 'folder-tree',
  glob: 'file-search',
  grep: 'text-search',
  project_search: 'search-eye',
  web_fetch: 'global-line',
  read_file: 'file-text',
  file_preview: 'git-pull-request',
  slash_command: 'slash-commands',
  lsp_diagnostics: 'bug',
  ask: 'question-answer',
  app_api_get: 'database-2',
  app_api_post: 'database-2',
  write_file: 'file-edit',
  edit_file: 'edit-2',
  multi_edit: 'list-plus',
  delete_range: 'eraser',
  delete_symbol: 'code-s-slash',
  todo_write: 'checkbox-multiple',
  complete_step: 'verified-badge',
  remember: 'brain',
  task: 'robot',
  explore: 'search-eye',
  research: 'global-line',
  review: 'git-pull-request',
  security_review: 'shield-check',
  bash: 'terminal-box',
  bash_output: 'terminal-window',
  wait: 'time-line',
  kill_shell: 'close-circle'
}

export const LOCAL_TOOL_CATEGORY_MAP: Record<string, string> = {
  file_stat: 'filesystem',
  ls: 'filesystem',
  file_search: 'filesystem',
  project_tree: 'filesystem',
  glob: 'filesystem',
  grep: 'filesystem',
  project_search: 'filesystem',
  web_fetch: 'network',
  read_file: 'filesystem',
  file_preview: 'filesystem',
  slash_command: 'command',
  lsp_diagnostics: 'diagnostics',
  ask: 'interaction',
  app_api_get: 'backend',
  app_api_post: 'backend',
  write_file: 'filesystem',
  edit_file: 'filesystem',
  multi_edit: 'filesystem',
  delete_range: 'filesystem',
  delete_symbol: 'filesystem',
  todo_write: 'planning',
  complete_step: 'planning',
  remember: 'memory',
  task: 'agent',
  explore: 'agent',
  research: 'agent',
  review: 'agent',
  security_review: 'agent',
  bash: 'terminal',
  bash_output: 'terminal',
  wait: 'terminal',
  kill_shell: 'terminal'
}

export const LOCAL_SUBAGENT_TOOL_NAMES = [
  'task',
  'explore',
  'research',
  'review',
  'security_review'
] as const

const LOCAL_SUBAGENT_TOOL_NAME_SET = new Set<string>(LOCAL_SUBAGENT_TOOL_NAMES)

export function isTerminalToolName(name: string) {
  return name === 'bash'
}

export function isTaskToolName(name: string) {
  return LOCAL_SUBAGENT_TOOL_NAME_SET.has(String(name || '').trim())
}

export function isAskToolName(name: string) {
  return name === 'ask'
}

export function normalizeExitCode(value: unknown): number | null {
  const code = Number(value)
  if (!Number.isFinite(code)) return null
  if (code > 0x7fffffff) return code - 0x100000000
  return code
}
