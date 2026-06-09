import type {
  ToolPermissionMode,
  ToolPermissionSelection
} from '@/store/modules/aiSettings'

export interface ToolPermissionMeta {
  value: ToolPermissionSelection
  label: string
  desc: string
  icon: string
  type: 'default' | 'primary' | 'success' | 'info'
  reasonixMode: 'plan' | 'ask' | 'allow' | 'deny'
}

const TOOL_PERMISSION_META_MAP: Record<ToolPermissionSelection, ToolPermissionMeta> = {
  plan: {
    value: 'plan',
    label: '计划',
    desc: '只读探索，可生成任务列表和 Diff 预览，不会写入文件',
    icon: 'ri:eye-line',
    type: 'info',
    reasonixMode: 'plan'
  },
  ask: {
    value: 'ask',
    label: '询问',
    desc: '接近 Reasonix 的 ask，写入或执行命令前需要确认',
    icon: 'ri:folder-shield-2-line',
    type: 'primary',
    reasonixMode: 'ask'
  },
  autonomous: {
    value: 'autonomous',
    label: '允许',
    desc: '接近 Reasonix 的 allow，低风险改动可直接执行，高风险仍需确认',
    icon: 'ri:flashlight-line',
    type: 'success',
    reasonixMode: 'allow'
  },
  off: {
    value: 'off',
    label: '禁止',
    desc: '接近 Reasonix 的 deny，不允许调用本地工具',
    icon: 'ri:forbid-2-line',
    type: 'default',
    reasonixMode: 'deny'
  }
}

const TOOL_PERMISSION_ORDER: ToolPermissionSelection[] = ['plan', 'ask', 'autonomous', 'off']

export function getToolPermissionMeta(mode: ToolPermissionSelection): ToolPermissionMeta {
  return TOOL_PERMISSION_META_MAP[mode] || TOOL_PERMISSION_META_MAP.plan
}

export function getActiveToolPermissionMeta(
  planMode: boolean,
  mode: ToolPermissionMode
): ToolPermissionMeta {
  return getToolPermissionMeta(planMode ? 'plan' : mode)
}

export function getToolPermissionOptions(): ToolPermissionMeta[] {
  return TOOL_PERMISSION_ORDER.map((mode) => getToolPermissionMeta(mode))
}

export function getToolPermissionHint(planMode: boolean, mode: ToolPermissionMode): string {
  if (planMode) {
    return '计划模式：仅预览，不会写入文件'
  }
  if (mode === 'autonomous') {
    return '允许模式：低风险 Diff 可能自动落地，高风险改动仍需确认'
  }
  if (mode === 'ask') {
    return '询问模式：应用前需要确认，行为接近 Reasonix 的 ask'
  }
  return '禁止模式：本地工具已关闭'
}

export function getToolPermissionReadonlyHint(planMode: boolean, mode: ToolPermissionMode): string {
  if (planMode) return '当前处于计划模式，只能生成和查看 Diff 预览，不会写入文件。'
  if (mode === 'off') return '当前处于禁止模式，只能查看 Diff，不能应用。'
  return ''
}

export function getToolPermissionBlockedMessage(planMode: boolean, mode: ToolPermissionMode): string {
  if (planMode) return '当前处于计划模式，不能应用 Diff'
  if (mode === 'off') return '当前处于禁止模式，不能应用 Diff'
  return ''
}

export function buildToolPermissionPrompt(planMode: boolean, mode: ToolPermissionMode): string {
  if (planMode) {
    return [
      '当前本地工具权限为“计划模式”。',
      '你只能读取文件、搜索项目、生成 Diff 预览和维护任务列表，不能直接写入、编辑、删除文件，也不能执行终端命令。',
      '如果用户要求修改文件，请明确说明当前只提供只读分析和 Diff 预览。'
    ].join('\n')
  }

  if (mode === 'off') {
    return [
      '当前本地工具权限为“禁止模式”。',
      '你不能调用任何本地文件、项目或终端工具。',
      '如果用户要求读取或修改工作区，请直接说明当前已禁用本地工具。'
    ].join('\n')
  }

  if (mode === 'ask') {
    return [
      '当前本地工具权限为“询问模式”，行为接近 Reasonix 的 ask。',
      '你可以读取文件、维护任务列表、生成 Diff 预览；写入文件或执行终端命令前需要等待用户确认。',
      '写入类工具会基于明确路径和精确文本替换执行；如果原文不匹配，工具会失败，不要声称已经成功写入。'
    ].join('\n')
  }

  return [
    '当前本地工具权限为“允许模式”，行为接近 Reasonix 的 allow。',
    '你可以在工作区内自动读取文件、维护任务列表、生成 Diff 预览，并执行低风险写入；高风险写入或越界命令仍需确认。',
    '写入类工具会基于明确路径和精确文本替换执行；如果原文不匹配，工具会失败，不要声称已经成功写入。'
  ].join('\n')
}
