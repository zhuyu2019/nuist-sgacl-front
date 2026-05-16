import { exec } from 'child_process'
import { promisify } from 'util'
import { existsSync } from 'fs'

const execAsync = promisify(exec)
const MAX_COMMAND_LENGTH = 10000
const MAX_STDOUT_LENGTH = 10000
const MAX_STDERR_LENGTH = 5000
const EXEC_TIMEOUT = 60000

export async function executeLocalTool(
  command: string,
  workdir?: string
): Promise<{
  stdout: string
  stderr: string
  exitCode: number
  durationMs: number
}> {
  if (command.length > MAX_COMMAND_LENGTH) {
    throw new Error(`Command too long (${command.length} > ${MAX_COMMAND_LENGTH} chars)`)
  }

  if (workdir && !existsSync(workdir)) {
    throw new Error(`Working directory does not exist: ${workdir}`)
  }

  const startTime = Date.now()

  try {
    const options: any = {
      timeout: EXEC_TIMEOUT,
      maxBuffer: 10 * 1024 * 1024, // 10MB
      encoding: 'utf8'
    }
    if (workdir) {
      options.cwd = workdir
    }

    const { stdout, stderr } = await execAsync(command, options)
    const durationMs = Date.now() - startTime

    return {
      stdout: (stdout || '').toString().slice(0, MAX_STDOUT_LENGTH),
      stderr: (stderr || '').toString().slice(0, MAX_STDERR_LENGTH),
      exitCode: 0,
      durationMs
    }
  } catch (error: any) {
    const durationMs = Date.now() - startTime

    if (error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') {
      throw new Error('Command output exceeded maximum buffer size')
    }

    return {
      stdout: (error.stdout || '').toString().slice(0, MAX_STDOUT_LENGTH),
      stderr: (error.stderr || error.message || '').toString().slice(0, MAX_STDERR_LENGTH),
      exitCode: error.code || error.status || 1,
      durationMs
    }
  }
}
