export interface TraceEventItem {
  type: string
  data: any
  preview: string
  createdAt: string
}

export function parseTraceJson(value: unknown) {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

export function createTracePreview(value: unknown) {
  return JSON.stringify(value).slice(0, 500)
}

export function synthesizeTraceEventsFromSegments(message: any): TraceEventItem[] {
  if (!message?.segments?.length) return []
  const events: TraceEventItem[] = []
  for (const segment of message.segments) {
    if (segment.type === 'terminal') {
      const args = {
        command: segment.command,
        workdir: segment.workdir
      }
      events.push({
        type: 'tool.call',
        data: { callId: segment.toolCallId, name: 'bash', args },
        preview: createTracePreview({ name: 'bash', args }),
        createdAt: message.createdAt
      })
      events.push({
        type: 'tool.result',
        data: {
          callId: segment.toolCallId,
          name: 'bash',
          result: {
            ok: segment.status === 'done',
            command: segment.command,
            workdir: segment.workdir,
            exitCode: segment.exitCode,
            stdout: segment.output || segment.stdout || '',
            stderr: segment.stderr || ''
          }
        },
        preview: createTracePreview({
          exitCode: segment.exitCode,
          stderr: segment.stderr || ''
        }),
        createdAt: message.createdAt
      })
    }
    if (segment.type !== 'tool') continue
    for (const call of segment.calls || []) {
      events.push({
        type: 'tool.call',
        data: { callId: call.id, name: call.name, args: call.arguments || {} },
        preview: createTracePreview({ name: call.name, args: call.arguments || {} }),
        createdAt: message.createdAt
      })
      if (call.result === undefined) continue
      events.push({
        type: 'tool.result',
        data: {
          callId: call.id,
          name: call.name,
          result: parseTraceJson(call.result)
        },
        preview: String(call.result).slice(0, 500),
        createdAt: message.createdAt
      })
    }
  }
  return events
}
