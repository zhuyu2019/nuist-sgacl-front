export const PLACEHOLDER_ASSISTANT_CONTENT_RE =
  /^模型本[轮次].*思考.*(?:未返回|没有返回|未可发送|无可发送|没有可发送|未.*可发送正文|没有.*可发送正文|无.*可发送正文)/

export const PSEUDO_TOOL_CALL_CONTENT_RE =
  /(?:DSML\s*\|\s*tool_calls|tool_calls>|invoke\s+name=|<\/?(?:run_skill|app_api_get|app_api_post|tool_call|function_call|skill_name|tool_name|path)\b)/i

export function isPseudoToolCallContent(value: unknown) {
  const content = String(value || '').trim()
  return Boolean(content && PSEUDO_TOOL_CALL_CONTENT_RE.test(content))
}

export function isPlaceholderAssistantContent(value: unknown) {
  const content = String(value || '').trim()
  return Boolean(
    content &&
    (PLACEHOLDER_ASSISTANT_CONTENT_RE.test(content) || PSEUDO_TOOL_CALL_CONTENT_RE.test(content))
  )
}
