import type { BrowserWindow } from 'electron'
import {
  Client,
  type ConnectConfig,
  type ClientChannel,
  type FileEntryWithStats,
  type SFTPWrapper,
  type Stats
} from 'ssh2'
import { randomUUID } from 'crypto'
import { createServer, connect as connectTcp, type Server, type Socket } from 'net'

export interface SshConnectionConfig {
  name?: string
  host: string
  port?: number
  username: string
  password?: string
  privateKey?: string
  passphrase?: string
  timeout?: number
  cols?: number
  rows?: number
}

export interface SshSessionInfo {
  sessionId: string
  name: string
  host: string
  port: number
  username: string
}

export interface SshAgentSessionInfo extends SshSessionInfo {
  connected: boolean
}

export interface SshActionResult {
  success: boolean
  error?: string
}

export interface SshCommandExecResult {
  success: boolean
  command: string
  stdout: string
  stderr: string
  output: string
  exitCode: number | null
  signal: string | null
  durationMs: number
  timedOut: boolean
  outputTruncated: boolean
}

export interface SshFileEntry {
  name: string
  path: string
  size: number
  modifyTime: number
  mode: string
  isDirectory: boolean
  isSymbolicLink: boolean
}

export interface SshDirectoryListResult {
  path: string
  files: SshFileEntry[]
}

export interface SshFileTransferResult {
  name: string
  size: number
  dataBase64: string
}

export interface SshFileReadResult {
  path: string
  size: number
  content: string
  encoding: 'utf8'
  truncated: boolean
}

export interface SshMonitorProcess {
  pid: number
  name: string
  username: string
  cpuPercent: number
  memoryPercent: number
  memoryRss: number
  status: string
  startTime: string
  elapsedTime: string
  command: string
}

export interface SshMonitorSnapshot {
  timestamp: number
  uptime: string
  cpu: {
    usagePercent: number
    cores: number
    load1: number
    load5: number
    load15: number
  }
  memory: {
    total: number
    used: number
    free: number
    available: number
    usedPercent: number
  }
  disk: {
    total: number
    used: number
    free: number
    usedPercent: number
    readBytes: number
    writeBytes: number
  }
  network: {
    rxBytes: number
    txBytes: number
  }
  processes: SshMonitorProcess[]
}

export type SshPortForwardType = 'local' | 'remote'
export type SshPortForwardStatus = 'running' | 'stopped' | 'error'

export interface SshPortForwardInput {
  name?: string
  type: SshPortForwardType
  bindAddr?: string
  bindPort: number
  remoteHost?: string
  remotePort: number
}

export interface SshPortForward extends Required<SshPortForwardInput> {
  id: string
  sessionId: string
  status: SshPortForwardStatus
  error?: string
  createdAt: number
  activeConns: number
  totalConns: number
  bytesSent: number
  bytesRecv: number
}

export interface SshFirewallRule {
  index: number
  chain: string
  target: string
  protocol: string
  source: string
  dest: string
  port: string
  comment: string
  raw: string
}

export interface SshFirewallInfo {
  type: 'iptables' | 'firewalld' | 'ufw' | 'unknown'
  status: 'active' | 'inactive' | 'unknown' | 'error'
  rules: SshFirewallRule[]
  rawOutput: string
  chains: string[]
}

export interface SshFirewallRuleInput {
  chain?: string
  target?: string
  protocol?: string
  port?: string
  source?: string
  comment?: string
}

export interface SshFirewallDeleteInput {
  chain?: string
  index: number
  port?: string
  protocol?: string
}

export interface SshFirewallCommandResult {
  output: string
}

export interface SshGuardianProcess {
  id: string
  name: string
  command: string
  workDir: string
  status: 'running' | 'stopped' | 'failed' | 'unknown'
  pid: number
  autoRestart: boolean
  logPath: string
  createdAt: number
  restarts: number
}

export interface SshGuardianInput {
  name: string
  command: string
  workDir?: string
  autoRestart?: boolean
}

interface SshSession {
  id: string
  config: SshConnectionConfig
  client: Client
  shell: ClientChannel
  window: BrowserWindow
  visibleCommandQueue: Promise<unknown>
  hiddenOutputPatterns: RegExp[]
  sftp?: SFTPWrapper
  sftpPromise?: Promise<SFTPWrapper>
  portForwards: Map<string, SshPortForward>
  portForwardStates: Map<string, PortForwardState>
  remoteForwardListenerReady: boolean
}

interface PortForwardState {
  server?: Server
  sockets: Set<Socket>
  activeConns: number
  totalConns: number
  bytesSent: number
  bytesRecv: number
}

const DEFAULT_PORT = 22
const DEFAULT_TIMEOUT_SECONDS = 30
const DEFAULT_COLS = 120
const DEFAULT_ROWS = 36
const ALLOWED_PROCESS_SIGNALS = new Set(['TERM', 'HUP', 'INT', 'QUIT', 'KILL', 'STOP', 'CONT'])
const FIREWALL_TYPES = ['iptables', 'firewalld', 'ufw', 'unknown'] as const
const FIREWALL_CHAINS = new Set([
  'INPUT',
  'OUTPUT',
  'FORWARD',
  'IN',
  'OUT',
  'public',
  'trusted',
  'drop',
  'block',
  'dmz',
  'home',
  'work',
  'internal',
  'external'
])
const FIREWALL_TARGETS = new Set(['ACCEPT', 'DROP', 'REJECT', 'allow', 'deny'])
const FIREWALL_PROTOCOLS = new Set(['tcp', 'udp', 'icmp', 'all', 'service', 'tcp+udp'])
const FIREWALL_COMMAND_PREFIXES = ['iptables', 'ufw', 'firewall-cmd', 'nft', 'ip6tables']
const GUARDIAN_SERVICE_PREFIX = 'pzssh-'
const SSH_AI_DONE_MARKER_PATTERN = /(?:\r?\n)?__NUIST_SSH_AI_DONE_[A-Za-z0-9_]+__:\d*\r?\n?/g
const SSH_AI_DONE_COMMAND_PATTERN =
  /__nuist_ai_exi[tz]=\$\?;\s*echo\s+__NUIST_SSH_AI_DONE_[A-Za-z0-9_]+__:\$__nuist_ai_exi[tz]\r?\n?/g
const MONITOR_SCRIPT = String.raw`echo 'NUIST_MONITOR_V1'
uptime_seconds=$(awk '{print $1}' /proc/uptime 2>/dev/null)
printf 'metric\tuptime_seconds\t%s\n' "$uptime_seconds"
cpu_usage=$(LC_ALL=C top -bn1 2>/dev/null | awk '/Cpu\(s\)|%Cpu/ { for (i=1;i<=NF;i++) if ($i ~ /^id,?$/) { print 100-$(i-1); exit } }')
if [ -z "$cpu_usage" ]; then cpu_usage=$(awk '/^cpu / { idle=$5; total=0; for (i=2;i<=NF;i++) total+=$i; if (total>0) printf "%.2f", (total-idle)*100/total; else print 0 }' /proc/stat 2>/dev/null); fi
cpu_cores=$(getconf _NPROCESSORS_ONLN 2>/dev/null || nproc 2>/dev/null || echo 0)
load_line=$(cat /proc/loadavg 2>/dev/null | awk '{print $1"\t"$2"\t"$3}')
printf 'metric\tcpu_usage\t%s\n' "$cpu_usage"
printf 'metric\tcpu_cores\t%s\n' "$cpu_cores"
printf 'metric\tload\t%s\n' "$load_line"
awk '
  /^MemTotal:/ { total=$2*1024 }
  /^MemFree:/ { free=$2*1024 }
  /^MemAvailable:/ { available=$2*1024 }
  END {
    if (available == 0) available = free
    used = total - available
    percent = total > 0 ? used * 100 / total : 0
    printf "metric\tmemory_total\t%.0f\nmetric\tmemory_used\t%.0f\nmetric\tmemory_free\t%.0f\nmetric\tmemory_available\t%.0f\nmetric\tmemory_percent\t%.2f\n", total, used, free, available, percent
  }
' /proc/meminfo 2>/dev/null
df -B1 -P / 2>/dev/null | awk 'NR==2 { used=$3; total=$2; free=$4; percent=total>0?used*100/total:0; printf "metric\tdisk_total\t%s\nmetric\tdisk_used\t%s\nmetric\tdisk_free\t%s\nmetric\tdisk_percent\t%.2f\n", total, used, free, percent }'
awk '{
  name=$3;
  if (name ~ /^(loop|ram|sr)/) next;
  read+=$6*512;
  write+=$10*512;
} END { printf "metric\tdisk_read\t%.0f\nmetric\tdisk_write\t%.0f\n", read, write }' /proc/diskstats 2>/dev/null
awk -F'[: ]+' 'NR>2 && $2!="lo" { rx+=$3; tx+=$11 } END { printf "metric\tnet_rx\t%.0f\nmetric\tnet_tx\t%.0f\n", rx, tx }' /proc/net/dev 2>/dev/null
ps -eo pid,user,pcpu,pmem,rss,stat,start,etime,args --sort=-pcpu 2>/dev/null | head -n 16 | awk 'NR>1 {
  pid=$1; user=$2; cpu=$3; mem=$4; rss=$5*1024; stat=$6; start=$7; elapsed=$8;
  $1=$2=$3=$4=$5=$6=$7=$8="";
  sub(/^[ \t]+/, "");
  cmd=$0;
  name=cmd;
  sub(/^.*\//, "", name);
  sub(/[ \t].*$/, "", name);
  gsub(/\t/, " ", cmd);
  printf "process\t%s\t%s\t%s\t%s\t%.0f\t%s\t%s\t%s\t%s\t%s\n", pid, user, cpu, mem, rss, stat, start, elapsed, name, cmd
}'`

function normalizeConfig(
  config: SshConnectionConfig
): Required<Pick<SshConnectionConfig, 'host' | 'username'>> & SshConnectionConfig {
  return {
    ...config,
    host: String(config.host || '').trim(),
    username: String(config.username || '').trim(),
    port: Number(config.port || DEFAULT_PORT),
    timeout: Number(config.timeout || DEFAULT_TIMEOUT_SECONDS),
    cols: Number(config.cols || DEFAULT_COLS),
    rows: Number(config.rows || DEFAULT_ROWS)
  }
}

function buildConnectConfig(config: SshConnectionConfig): ConnectConfig {
  const normalized = normalizeConfig(config)
  return {
    host: normalized.host,
    port: normalized.port,
    username: normalized.username,
    password: normalized.password || undefined,
    privateKey: normalized.privateKey || undefined,
    passphrase: normalized.passphrase || undefined,
    readyTimeout: Math.max(3, normalized.timeout || DEFAULT_TIMEOUT_SECONDS) * 1000,
    keepaliveInterval: 15000,
    keepaliveCountMax: 3,
    tryKeyboard: true
  }
}

function toFriendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error || '未知错误')
  if (/All configured authentication methods failed/i.test(message))
    return '认证失败，请检查用户名、密码或私钥'
  if (/Timed out/i.test(message)) return '连接超时，请检查主机地址、端口或网络'
  if (/ECONNREFUSED/i.test(message)) return '连接被拒绝，请检查 SSH 服务是否启动'
  if (/ENOTFOUND|EAI_AGAIN/i.test(message)) return '主机解析失败，请检查主机地址'
  if (/ECONNRESET/i.test(message)) return '连接被远程主机重置'
  if (/Cannot parse privateKey/i.test(message)) return '私钥格式无法解析'
  if (/No such file|no such file|not exist/i.test(message)) return '目录不存在或无法访问'
  return message
}

function normalizeRemotePath(remotePath: string): string {
  const trimmed = String(remotePath || '').trim()
  if (!trimmed) return '/'

  const normalized = trimmed.replace(/\\/g, '/').replace(/\/+/g, '/')
  if (normalized === '/') return '/'
  return normalized.endsWith('/') ? normalized.slice(0, -1) : normalized
}

function joinRemotePath(parentPath: string, name: string): string {
  const normalizedParent = normalizeRemotePath(parentPath)
  return normalizedParent === '/' ? `/${name}` : `${normalizedParent}/${name}`
}

function getRemoteBaseName(remotePath: string): string {
  const normalizedPath = normalizeRemotePath(remotePath)
  if (normalizedPath === '/') return '/'
  return normalizedPath.slice(normalizedPath.lastIndexOf('/') + 1) || 'download'
}

function getNumericMode(mode: number): string {
  return (mode & 0o777).toString(8).padStart(3, '0')
}

function mapFileEntry(parentPath: string, entry: FileEntryWithStats): SshFileEntry {
  return {
    name: entry.filename,
    path: joinRemotePath(parentPath, entry.filename),
    size: entry.attrs.size || 0,
    modifyTime: (entry.attrs.mtime || 0) * 1000,
    mode: getNumericMode(entry.attrs.mode || 0),
    isDirectory: entry.attrs.isDirectory(),
    isSymbolicLink: entry.attrs.isSymbolicLink()
  }
}

function parseNumber(value: string | undefined): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function shellQuote(value: string): string {
  return `'${String(value).replace(/'/g, `'\\''`)}'`
}

function sanitizeFirewallToken(value: string, fallback: string, allowed?: Set<string>): string {
  const trimmed = String(value || '').trim()
  if (!trimmed) return fallback
  if (allowed && !allowed.has(trimmed)) return fallback
  if (!/^[\w.+:/-]+$/.test(trimmed)) return fallback
  return trimmed
}

function sanitizeFirewallPort(value: string): string {
  const trimmed = String(value || '').trim()
  if (!trimmed) return ''
  if (!/^[\w.+:/,-]+$/.test(trimmed)) {
    throw new Error('端口或服务名称包含不支持的字符')
  }
  return trimmed
}

function sanitizeFirewallSource(value: string): string {
  const trimmed = String(value || '').trim()
  if (!trimmed) return ''
  if (!/^[\w.:/\-]+$/.test(trimmed)) {
    throw new Error('来源地址包含不支持的字符')
  }
  return trimmed
}

function normalizeFirewallType(value: string): SshFirewallInfo['type'] {
  const trimmed = String(value || '').trim()
  return FIREWALL_TYPES.includes(trimmed as SshFirewallInfo['type'])
    ? (trimmed as SshFirewallInfo['type'])
    : 'unknown'
}

function sanitizeGuardianName(name: string): string {
  const safeName = String(name || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64)
  if (!safeName) throw new Error('守护名称不能为空')
  return safeName
}

function sanitizeWorkingDirectory(workDir: string | undefined): string {
  const trimmed = String(workDir || '').trim()
  if (!trimmed) return '/tmp'
  if (!trimmed.startsWith('/')) throw new Error('工作目录必须是绝对路径')
  return trimmed
}

function normalizeGuardianStatus(status: string): SshGuardianProcess['status'] {
  const trimmed = String(status || '').trim()
  if (['active', 'activating', 'reloading'].includes(trimmed)) return 'running'
  if (['inactive', 'deactivating'].includes(trimmed)) return 'stopped'
  if (trimmed === 'failed') return 'failed'
  return 'unknown'
}

function formatUptime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const days = Math.floor(safeSeconds / 86400)
  const hours = Math.floor((safeSeconds % 86400) / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)

  if (days > 0) return `${days}天${hours}小时${minutes}分钟`
  if (hours > 0) return `${hours}小时${minutes}分钟`
  return `${minutes}分钟`
}

function stripTerminalControlSequences(text: string): string {
  return String(text || '')
    .replace(/\x1b\][^\x07]*(?:\x07|\x1b\\)/g, '')
    .replace(/\x1b[P^_].*?\x1b\\/g, '')
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\x9b[0-?]*[ -/]*[@-~]/g, '')
    .replace(/\ufffd\[[0-?]*[ -/]*[@-~]/g, '')
}

function escapeRegExp(value: string): string {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function looksLikeShellPrompt(line: string): boolean {
  const value = line.trim()
  if (!value) return false
  return /^[^\s@]+@[^:\s]+:[^#$\n]*[#$]\s*$/.test(value)
}

function cleanVisibleCommandOutput(rawOutput: string, command: string): string {
  let text = stripTerminalControlSequences(rawOutput)
    .replace(SSH_AI_DONE_COMMAND_PATTERN, '')
    .replace(SSH_AI_DONE_MARKER_PATTERN, '')
    .replace(/\r/g, '\n')

  const trimmedCommand = String(command || '').trim()
  if (trimmedCommand) {
    text = text.replace(new RegExp(`^\\s*${escapeRegExp(trimmedCommand)}\\s*\\n?`), '')
  }

  const lines = text.split('\n').map((line) => line.replace(/\s+$/g, ''))

  while (lines.length && !lines[0].trim()) lines.shift()
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop()
  while (lines.length && looksLikeShellPrompt(lines[lines.length - 1])) lines.pop()

  return lines.join('\n').trim()
}

function mapProcessStatus(status: string): string {
  const mainStatus = status.charAt(0)
  if (mainStatus === 'R') return '运行中'
  if (mainStatus === 'S') return '休眠'
  if (mainStatus === 'D') return '不可中断'
  if (mainStatus === 'Z') return '僵尸'
  if (mainStatus === 'T') return '已停止'
  if (mainStatus === 'I') return '空闲'
  return status || '--'
}

function parseIptablesChain(chain: string, output: string): SshFirewallRule[] {
  const rules: SshFirewallRule[] = []

  output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line) => {
      if (
        line.startsWith('Chain') ||
        line.startsWith('num') ||
        line.startsWith('target') ||
        line.startsWith('pkts')
      ) {
        return
      }

      const fields = line.split(/\s+/)
      if (fields.length < 6) return
      const hasVerboseColumns = /^\d+$/.test(fields[1] || '') && /^\d+$/.test(fields[2] || '')
      const targetIndex = hasVerboseColumns ? 3 : 1
      const protocolIndex = targetIndex + 1
      const sourceIndex = hasVerboseColumns ? 8 : 4
      const destIndex = sourceIndex + 1

      const rule: SshFirewallRule = {
        index: parseNumber(fields[0]),
        chain,
        target: fields[targetIndex] || '',
        protocol: fields[protocolIndex] || '',
        source: fields[sourceIndex] || '',
        dest: fields[destIndex] || '',
        port: '',
        comment: '',
        raw: line
      }

      for (let index = destIndex + 1; index < fields.length; index += 1) {
        const field = fields[index]
        if (field.startsWith('dpt:')) rule.port = field.slice(4)
        if (field === 'dpt:' && fields[index + 1]) rule.port = fields[index + 1]
      }

      const commentMatch = line.match(/\/\*\s*(.*?)\s*\*\//)
      if (commentMatch?.[1]) {
        rule.comment = commentMatch[1]
      }

      rules.push(rule)
    })

  return rules
}

function parseUfwRules(output: string): SshFirewallRule[] {
  const rules: SshFirewallRule[] = []

  output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line) => {
      if (
        line.startsWith('Status:') ||
        line.startsWith('To') ||
        line.startsWith('--') ||
        !line.startsWith('[')
      ) {
        return
      }

      const endIndex = line.indexOf(']')
      const index = endIndex > 1 ? parseNumber(line.slice(1, endIndex)) : 0
      const fields = line
        .slice(endIndex + 1)
        .trim()
        .split(/\s+/)
      if (fields.length < 2) return

      const portParts = String(fields[0] || '').split('/')
      const actionParts = [fields[1], fields[2]].filter(Boolean)
      const chain = fields[2] && ['IN', 'OUT'].includes(fields[2]) ? fields[2] : ''
      const source = fields.slice(chain ? 3 : 2).join(' ')

      rules.push({
        index,
        chain,
        target: actionParts.join(' '),
        protocol: portParts[1] || '',
        source,
        dest: '',
        port: portParts[0] || '',
        comment: '',
        raw: line
      })
    })

  return rules
}

function parseMonitorSnapshot(output: string): SshMonitorSnapshot {
  const snapshot: SshMonitorSnapshot = {
    timestamp: Date.now(),
    uptime: '--',
    cpu: {
      usagePercent: 0,
      cores: 0,
      load1: 0,
      load5: 0,
      load15: 0
    },
    memory: {
      total: 0,
      used: 0,
      free: 0,
      available: 0,
      usedPercent: 0
    },
    disk: {
      total: 0,
      used: 0,
      free: 0,
      usedPercent: 0,
      readBytes: 0,
      writeBytes: 0
    },
    network: {
      rxBytes: 0,
      txBytes: 0
    },
    processes: []
  }

  output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .forEach((line) => {
      if (line === 'NUIST_MONITOR_V1') return
      const parts = line.split('\t')

      if (parts[0] === 'metric') {
        const key = parts[1]
        const value = parseNumber(parts[2])
        if (key === 'uptime_seconds') snapshot.uptime = formatUptime(value)
        if (key === 'cpu_usage') snapshot.cpu.usagePercent = value
        if (key === 'cpu_cores') snapshot.cpu.cores = value
        if (key === 'load') {
          snapshot.cpu.load1 = parseNumber(parts[2])
          snapshot.cpu.load5 = parseNumber(parts[3])
          snapshot.cpu.load15 = parseNumber(parts[4])
        }
        if (key === 'memory_total') snapshot.memory.total = value
        if (key === 'memory_used') snapshot.memory.used = value
        if (key === 'memory_free') snapshot.memory.free = value
        if (key === 'memory_available') snapshot.memory.available = value
        if (key === 'memory_percent') snapshot.memory.usedPercent = value
        if (key === 'disk_total') snapshot.disk.total = value
        if (key === 'disk_used') snapshot.disk.used = value
        if (key === 'disk_free') snapshot.disk.free = value
        if (key === 'disk_percent') snapshot.disk.usedPercent = value
        if (key === 'disk_read') snapshot.disk.readBytes = value
        if (key === 'disk_write') snapshot.disk.writeBytes = value
        if (key === 'net_rx') snapshot.network.rxBytes = value
        if (key === 'net_tx') snapshot.network.txBytes = value
      }

      if (parts[0] === 'process') {
        snapshot.processes.push({
          pid: parseNumber(parts[1]),
          username: parts[2] || '',
          cpuPercent: parseNumber(parts[3]),
          memoryPercent: parseNumber(parts[4]),
          memoryRss: parseNumber(parts[5]),
          status: mapProcessStatus(parts[6] || ''),
          startTime: parts[7] || '--',
          elapsedTime: parts[8] || '--',
          name: parts[9] || '--',
          command: parts.slice(10).join('\t')
        })
      }
    })

  return snapshot
}

function normalizePort(value: number, label: string, allowZero = false): number {
  const port = Math.floor(Number(value))
  const min = allowZero ? 0 : 1
  if (!Number.isInteger(port) || port < min || port > 65535) {
    throw new Error(`${label}必须在 ${min}-${65535} 之间`)
  }
  return port
}

function cloneForward(forward: SshPortForward): SshPortForward {
  return { ...forward }
}

function toForwardError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error || '未知错误')
  if (/EADDRINUSE/i.test(message)) return '监听端口已被占用'
  if (/EACCES|permission/i.test(message)) return '没有权限监听该端口'
  if (/ECONNREFUSED/i.test(message)) return '目标服务拒绝连接'
  return message
}

export class SshSessionManager {
  private sessions = new Map<string, SshSession>()

  async testConnection(config: SshConnectionConfig): Promise<SshActionResult> {
    const client = new Client()
    const normalized = normalizeConfig(config)

    return await new Promise((resolve) => {
      let settled = false

      const finish = (result: SshActionResult) => {
        if (settled) return
        settled = true
        client.end()
        resolve(result)
      }

      client
        .on('ready', () => finish({ success: true }))
        .on('keyboard-interactive', (_name, _instructions, _lang, _prompts, finishKeyboard) => {
          finishKeyboard([normalized.password || ''])
        })
        .on('error', (error) => finish({ success: false, error: toFriendlyError(error) }))
        .connect(buildConnectConfig(normalized))
    })
  }

  async connect(config: SshConnectionConfig, window: BrowserWindow): Promise<SshSessionInfo> {
    const normalized = normalizeConfig(config)

    if (!normalized.host) throw new Error('请输入主机地址')
    if (!normalized.username) throw new Error('请输入用户名')
    if (!normalized.password && !normalized.privateKey) throw new Error('请输入密码或私钥')

    const client = new Client()
    const sessionId = randomUUID()

    return await new Promise((resolve, reject) => {
      let settled = false

      const fail = (error: unknown) => {
        if (settled) return
        settled = true
        client.end()
        reject(new Error(toFriendlyError(error)))
      }

      client
        .on('ready', () => {
          client.shell(
            {
              term: 'xterm-256color',
              cols: normalized.cols,
              rows: normalized.rows
            },
            (error, shell) => {
              if (error) {
                fail(error)
                return
              }

              if (settled) return
              settled = true

              const session: SshSession = {
                id: sessionId,
                config: normalized,
                client,
                shell,
                window,
                visibleCommandQueue: Promise.resolve(),
                hiddenOutputPatterns: [],
                portForwards: new Map(),
                portForwardStates: new Map(),
                remoteForwardListenerReady: false
              }
              this.sessions.set(sessionId, session)

              shell.on('data', (data: Buffer) => {
                this.emitVisibleShellData(session, data.toString('utf8'))
              })

              shell.stderr.on('data', (data: Buffer) => {
                this.emitVisibleShellData(session, data.toString('utf8'))
              })

              shell.on('close', () => {
                client.end()
                this.closeSession(sessionId, '会话已关闭')
              })

              client.on('close', () => {
                this.closeSession(sessionId, '连接已断开')
              })

              client.on('error', (clientError) => {
                this.emit(window, 'ssh:error', { sessionId, error: toFriendlyError(clientError) })
              })

              window.once('closed', () => {
                this.disconnect(sessionId)
              })

              resolve({
                sessionId,
                name: normalized.name || `${normalized.username}@${normalized.host}`,
                host: normalized.host,
                port: normalized.port || DEFAULT_PORT,
                username: normalized.username
              })
            }
          )
        })
        .on('keyboard-interactive', (_name, _instructions, _lang, _prompts, finishKeyboard) => {
          finishKeyboard([normalized.password || ''])
        })
        .on('error', fail)
        .connect(buildConnectConfig(normalized))
    })
  }

  write(sessionId: string, data: string): SshActionResult {
    const session = this.sessions.get(sessionId)
    if (!session) return { success: false, error: 'SSH 会话不存在或已断开' }
    session.shell.write(data)
    return { success: true }
  }

  resize(sessionId: string, cols: number, rows: number): SshActionResult {
    const session = this.sessions.get(sessionId)
    if (!session) return { success: false, error: 'SSH 会话不存在或已断开' }
    session.shell.setWindow(Math.max(2, rows), Math.max(2, cols), 0, 0)
    return { success: true }
  }

  getSessionInfo(sessionId: string): SshAgentSessionInfo {
    const session = this.getSession(sessionId)
    return {
      sessionId: session.id,
      name: session.config.name || `${session.config.username}@${session.config.host}`,
      host: session.config.host,
      port: session.config.port || DEFAULT_PORT,
      username: session.config.username,
      connected: true
    }
  }

  async listDirectory(sessionId: string, remotePath: string): Promise<SshDirectoryListResult> {
    const session = this.getSession(sessionId)
    const normalizedPath = normalizeRemotePath(remotePath)
    const sftp = await this.getSftp(session)
    const files = await this.sftpReadDir(sftp, normalizedPath)

    return {
      path: normalizedPath,
      files: files
        .filter((file) => file.filename !== '.' && file.filename !== '..')
        .map((file) => mapFileEntry(normalizedPath, file))
        .sort((a, b) => {
          if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1
          return a.name.localeCompare(b.name, 'zh-CN', { sensitivity: 'base' })
        })
    }
  }

  async uploadFile(
    sessionId: string,
    remotePath: string,
    dataBase64: string
  ): Promise<SshActionResult> {
    const session = this.getSession(sessionId)
    const sftp = await this.getSftp(session)
    const normalizedPath = normalizeRemotePath(remotePath)
    const data = Buffer.from(String(dataBase64 || ''), 'base64')

    await this.sftpWriteFile(sftp, normalizedPath, data)
    return { success: true }
  }

  async downloadFile(sessionId: string, remotePath: string): Promise<SshFileTransferResult> {
    const session = this.getSession(sessionId)
    const sftp = await this.getSftp(session)
    const normalizedPath = normalizeRemotePath(remotePath)
    const stats = await this.sftpLstat(sftp, normalizedPath)

    if (stats.isDirectory()) {
      throw new Error('当前暂不支持直接下载目录')
    }

    const data = await this.sftpReadFile(sftp, normalizedPath)
    return {
      name: getRemoteBaseName(normalizedPath),
      size: data.length,
      dataBase64: data.toString('base64')
    }
  }

  async readTextFile(
    sessionId: string,
    remotePath: string,
    maxBytes = 65536
  ): Promise<SshFileReadResult> {
    const session = this.getSession(sessionId)
    const sftp = await this.getSftp(session)
    const normalizedPath = normalizeRemotePath(remotePath)
    const stats = await this.sftpLstat(sftp, normalizedPath)

    if (stats.isDirectory()) {
      throw new Error('不能按文本读取目录')
    }

    const data = await this.sftpReadFile(sftp, normalizedPath)
    const safeMaxBytes = Math.min(512 * 1024, Math.max(1024, Math.floor(Number(maxBytes) || 65536)))
    const sliced = data.subarray(0, safeMaxBytes)
    return {
      path: normalizedPath,
      size: data.length,
      content: sliced.toString('utf8'),
      encoding: 'utf8',
      truncated: data.length > safeMaxBytes
    }
  }

  async deletePath(sessionId: string, remotePath: string): Promise<SshActionResult> {
    const session = this.getSession(sessionId)
    const sftp = await this.getSftp(session)
    const normalizedPath = normalizeRemotePath(remotePath)

    if (normalizedPath === '/') {
      throw new Error('不能删除根目录')
    }

    await this.removePathRecursive(sftp, normalizedPath)
    return { success: true }
  }

  async renamePath(sessionId: string, oldPath: string, newPath: string): Promise<SshActionResult> {
    const session = this.getSession(sessionId)
    const sftp = await this.getSftp(session)
    const normalizedOldPath = normalizeRemotePath(oldPath)
    const normalizedNewPath = normalizeRemotePath(newPath)

    if (normalizedOldPath === '/' || normalizedNewPath === '/') {
      throw new Error('不能重命名根目录')
    }

    await this.sftpRename(sftp, normalizedOldPath, normalizedNewPath)
    return { success: true }
  }

  async createDirectory(sessionId: string, remotePath: string): Promise<SshActionResult> {
    const session = this.getSession(sessionId)
    const sftp = await this.getSftp(session)
    const normalizedPath = normalizeRemotePath(remotePath)

    if (normalizedPath === '/') {
      throw new Error('目录名称不能为空')
    }

    await this.sftpMkdir(sftp, normalizedPath)
    return { success: true }
  }

  async getMonitorSnapshot(sessionId: string): Promise<SshMonitorSnapshot> {
    const output = await this.exec(sessionId, MONITOR_SCRIPT)
    return parseMonitorSnapshot(output)
  }

  async execCommand(
    sessionId: string,
    command: string,
    timeoutMs = 30000
  ): Promise<SshCommandExecResult> {
    const trimmed = String(command || '').trim()
    if (!trimmed) throw new Error('命令不能为空')

    const startedAt = Date.now()
    const result = await this.execDetailed(sessionId, trimmed, {
      timeoutMs: Math.min(120000, Math.max(1000, Math.floor(Number(timeoutMs) || 30000))),
      maxOutputBytes: 128 * 1024
    })

    return {
      ...result,
      command: trimmed,
      durationMs: Date.now() - startedAt
    }
  }

  async execCommandVisible(
    sessionId: string,
    command: string,
    timeoutMs = 30000
  ): Promise<SshCommandExecResult> {
    const session = this.getSession(sessionId)
    const task = session.visibleCommandQueue
      .catch(() => undefined)
      .then(() => this.execCommandInVisibleShell(session, command, timeoutMs))
    session.visibleCommandQueue = task
    return await task
  }

  async sendProcessSignal(
    sessionId: string,
    pid: number,
    signal: string
  ): Promise<SshActionResult> {
    const safePid = Math.floor(Number(pid))
    const safeSignal = String(signal || '')
      .trim()
      .toUpperCase()

    if (!Number.isInteger(safePid) || safePid <= 0) {
      throw new Error('进程 PID 无效')
    }

    if (!ALLOWED_PROCESS_SIGNALS.has(safeSignal)) {
      throw new Error('不支持的进程信号')
    }

    await this.exec(sessionId, `kill -${safeSignal} ${safePid}`)
    return { success: true }
  }

  async killProcess(sessionId: string, pid: number): Promise<SshActionResult> {
    return await this.sendProcessSignal(sessionId, pid, 'KILL')
  }

  async getFirewallInfo(sessionId: string): Promise<SshFirewallInfo> {
    const type = normalizeFirewallType(await this.detectFirewallType(sessionId))

    if (type === 'iptables') return await this.loadIptablesFirewall(sessionId)
    if (type === 'firewalld') return await this.loadFirewalldFirewall(sessionId)
    if (type === 'ufw') return await this.loadUfwFirewall(sessionId)

    return {
      type: 'unknown',
      status: 'unknown',
      rules: [],
      rawOutput: '未检测到支持的防火墙（iptables / firewalld / ufw）',
      chains: []
    }
  }

  async addFirewallRule(sessionId: string, input: SshFirewallRuleInput): Promise<SshActionResult> {
    const type = normalizeFirewallType(await this.detectFirewallType(sessionId))
    const protocol = sanitizeFirewallToken(input.protocol || 'tcp', 'tcp', FIREWALL_PROTOCOLS)
    const port = sanitizeFirewallPort(input.port || '')
    const source = sanitizeFirewallSource(input.source || '')

    if (!port) throw new Error('请填写端口或服务名称')

    if (type === 'iptables') {
      const chain = sanitizeFirewallToken(input.chain || 'INPUT', 'INPUT', FIREWALL_CHAINS)
      const target = sanitizeFirewallToken(input.target || 'ACCEPT', 'ACCEPT', FIREWALL_TARGETS)
      const comment = String(input.comment || '').trim()
      const protocols = protocol === 'tcp+udp' ? ['tcp', 'udp'] : [protocol]
      for (const targetProtocol of protocols) {
        let command = `iptables -A ${chain} -p ${targetProtocol} -s ${source || '0.0.0.0/0'} -j ${target}`
        if (port) command += ` --dport ${port}`
        if (comment) command += ` -m comment --comment ${shellQuote(comment)}`
        await this.exec(sessionId, command)
      }
      await this.exec(sessionId, 'iptables-save > /etc/iptables/rules.v4 2>/dev/null || true')
      return { success: true }
    }

    if (type === 'firewalld') {
      const zone = sanitizeFirewallToken(input.chain || 'public', 'public', FIREWALL_CHAINS)
      const protocols = protocol === 'tcp+udp' ? ['tcp', 'udp'] : [protocol]
      for (const targetProtocol of protocols) {
        if (port.includes('/') || port.includes(':') || /^[0-9,-]+$/.test(port)) {
          await this.exec(
            sessionId,
            `firewall-cmd --zone=${zone} --add-port=${port}/${targetProtocol} --permanent 2>/dev/null`
          )
        } else {
          try {
            await this.exec(
              sessionId,
              `firewall-cmd --zone=${zone} --add-service=${port} --permanent 2>/dev/null`
            )
          } catch {
            await this.exec(
              sessionId,
              `firewall-cmd --zone=${zone} --add-port=${port}/${targetProtocol} --permanent 2>/dev/null`
            )
          }
        }
      }
      await this.exec(sessionId, 'firewall-cmd --reload 2>/dev/null')
      return { success: true }
    }

    if (type === 'ufw') {
      const target = String(input.target || '').toUpperCase()
      const action =
        target === 'DROP' || target === 'REJECT' || target === 'DENY' ? 'deny' : 'allow'
      const protocolSuffix =
        protocol && protocol !== 'all' && protocol !== 'tcp+udp' ? `/${protocol}` : ''
      let command = `ufw ${action} ${port}${protocolSuffix}`
      if (source && source !== 'anywhere' && source !== '0.0.0.0/0') {
        command += ` from ${source}`
      }
      await this.exec(sessionId, command)
      return { success: true }
    }

    throw new Error('不支持的防火墙类型')
  }

  async deleteFirewallRule(
    sessionId: string,
    input: SshFirewallDeleteInput
  ): Promise<SshActionResult> {
    const type = normalizeFirewallType(await this.detectFirewallType(sessionId))
    const index = Math.floor(Number(input.index))
    if (!Number.isInteger(index) || index <= 0) throw new Error('规则序号无效')

    if (type === 'iptables') {
      const chain = sanitizeFirewallToken(input.chain || 'INPUT', 'INPUT', FIREWALL_CHAINS)
      await this.exec(sessionId, `iptables -D ${chain} ${index}`)
      await this.exec(sessionId, 'iptables-save > /etc/iptables/rules.v4 2>/dev/null || true')
      return { success: true }
    }

    if (type === 'firewalld') {
      const zone = sanitizeFirewallToken(input.chain || 'public', 'public', FIREWALL_CHAINS)
      const protocol = sanitizeFirewallToken(input.protocol || 'tcp', 'tcp', FIREWALL_PROTOCOLS)
      const port = sanitizeFirewallPort(input.port || '')
      if (!port) throw new Error('firewalld 删除规则需要端口或服务名称')
      try {
        await this.exec(
          sessionId,
          `firewall-cmd --zone=${zone} --remove-port=${port}/${protocol} --permanent 2>/dev/null`
        )
      } catch {
        await this.exec(
          sessionId,
          `firewall-cmd --zone=${zone} --remove-service=${port} --permanent 2>/dev/null`
        )
      }
      await this.exec(sessionId, 'firewall-cmd --reload 2>/dev/null')
      return { success: true }
    }

    if (type === 'ufw') {
      await this.exec(sessionId, `echo y | ufw delete ${index} 2>/dev/null`)
      return { success: true }
    }

    throw new Error('不支持的防火墙类型')
  }

  async toggleFirewall(sessionId: string, enable: boolean): Promise<SshActionResult> {
    const type = normalizeFirewallType(await this.detectFirewallType(sessionId))

    if (type === 'ufw') {
      await this.exec(sessionId, enable ? 'ufw --force enable' : 'ufw --force disable')
      return { success: true }
    }

    if (type === 'firewalld') {
      await this.exec(
        sessionId,
        enable ? 'systemctl start firewalld 2>/dev/null' : 'systemctl stop firewalld 2>/dev/null'
      )
      return { success: true }
    }

    if (type === 'iptables') {
      if (enable) {
        await this.exec(
          sessionId,
          'iptables-restore < /etc/iptables/rules.v4 2>/dev/null || (iptables -P INPUT ACCEPT && iptables -P OUTPUT ACCEPT && iptables -P FORWARD ACCEPT)'
        )
      } else {
        await this.exec(
          sessionId,
          'mkdir -p /etc/iptables && iptables-save > /etc/iptables/rules.v4 2>/dev/null; iptables -F && iptables -X && iptables -P INPUT ACCEPT && iptables -P OUTPUT ACCEPT && iptables -P FORWARD ACCEPT'
        )
      }
      return { success: true }
    }

    throw new Error('不支持的防火墙类型')
  }

  async runFirewallCommand(sessionId: string, command: string): Promise<SshFirewallCommandResult> {
    const trimmed = String(command || '').trim()
    if (!trimmed) throw new Error('请输入防火墙命令')
    const allowed = FIREWALL_COMMAND_PREFIXES.some(
      (prefix) => trimmed === prefix || trimmed.startsWith(`${prefix} `)
    )
    if (!allowed) {
      throw new Error('只允许执行防火墙相关命令（iptables / ufw / firewall-cmd / nft / ip6tables）')
    }
    return { output: await this.exec(sessionId, trimmed) }
  }

  async listGuardians(sessionId: string): Promise<SshGuardianProcess[]> {
    const output = await this.exec(
      sessionId,
      "systemctl list-units --type=service --all --no-pager 2>/dev/null | grep 'pzssh-' | awk '{print $1}' || true"
    )
    const units = output
      .split(/\r?\n/)
      .map((unit) => unit.trim())
      .filter((unit) => unit.startsWith(GUARDIAN_SERVICE_PREFIX) && unit.endsWith('.service'))

    const processes: SshGuardianProcess[] = []
    for (const unit of units) {
      const name = unit.slice(GUARDIAN_SERVICE_PREFIX.length, -'.service'.length)
      const details = await this.getGuardianDetails(sessionId, unit, name)
      processes.push(details)
    }

    return processes.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { sensitivity: 'base' }))
  }

  async createGuardian(sessionId: string, input: SshGuardianInput): Promise<SshActionResult> {
    const name = sanitizeGuardianName(input.name)
    const command = String(input.command || '').trim()
    if (!command) throw new Error('启动命令不能为空')

    const workDir = sanitizeWorkingDirectory(input.workDir)
    const restartPolicy = input.autoRestart === false ? 'no' : 'on-failure'
    const unitName = `${GUARDIAN_SERVICE_PREFIX}${name}.service`
    const serviceContent = `[Unit]
Description=pzssh guardian: ${name}
After=network.target

[Service]
Type=simple
ExecStart=/bin/sh -c ${shellQuote(command)}
WorkingDirectory=${workDir}
Restart=${restartPolicy}
RestartSec=3

[Install]
WantedBy=multi-user.target
`
    const encoded = Buffer.from(serviceContent, 'utf8').toString('base64')
    const servicePath = `/etc/systemd/system/${unitName}`

    await this.exec(sessionId, `echo ${encoded} | base64 -d > ${servicePath}`)
    await this.exec(sessionId, 'systemctl daemon-reload')
    await this.exec(sessionId, `systemctl enable ${unitName} 2>/dev/null || true`)
    await this.exec(sessionId, `systemctl start ${unitName}`)
    return { success: true }
  }

  async startGuardian(sessionId: string, name: string): Promise<SshActionResult> {
    await this.exec(sessionId, `systemctl start ${this.getGuardianUnitName(name)}`)
    return { success: true }
  }

  async stopGuardian(sessionId: string, name: string): Promise<SshActionResult> {
    await this.exec(sessionId, `systemctl stop ${this.getGuardianUnitName(name)}`)
    return { success: true }
  }

  async restartGuardian(sessionId: string, name: string): Promise<SshActionResult> {
    await this.exec(sessionId, `systemctl restart ${this.getGuardianUnitName(name)}`)
    return { success: true }
  }

  async deleteGuardian(sessionId: string, name: string): Promise<SshActionResult> {
    const unitName = this.getGuardianUnitName(name)
    await this.exec(
      sessionId,
      `systemctl stop ${unitName} 2>/dev/null || true; systemctl disable ${unitName} 2>/dev/null || true; rm -f /etc/systemd/system/${unitName}; rm -f /var/log/${unitName.replace(/\.service$/, '')}.log; systemctl daemon-reload`
    )
    return { success: true }
  }

  async getGuardianLogs(sessionId: string, name: string, lines = 500): Promise<string> {
    const safeLines = Math.min(2000, Math.max(10, Math.floor(Number(lines) || 500)))
    return await this.exec(
      sessionId,
      `journalctl -u ${this.getGuardianUnitName(name)} -n ${safeLines} --no-pager -o short-iso 2>/dev/null || true`
    )
  }

  listPortForwards(sessionId: string): SshPortForward[] {
    const session = this.getSession(sessionId)
    return this.listPortForwardsBySession(session)
  }

  private listPortForwardsBySession(session: SshSession): SshPortForward[] {
    return Array.from(session.portForwards.values())
      .map((forward) => this.getForwardWithStats(session, forward.id))
      .filter(Boolean)
      .map((forward) => cloneForward(forward as SshPortForward))
      .sort((a, b) => a.createdAt - b.createdAt)
  }

  addPortForward(sessionId: string, input: SshPortForwardInput): SshPortForward {
    const session = this.getSession(sessionId)
    const type = input.type === 'remote' ? 'remote' : 'local'
    const bindAddr =
      String(input.bindAddr || '').trim() || (type === 'local' ? '127.0.0.1' : '0.0.0.0')
    const remoteHost = String(input.remoteHost || '').trim() || '127.0.0.1'
    const bindPort = normalizePort(
      input.bindPort,
      type === 'local' ? '本地监听端口' : '远程开放端口',
      type === 'local'
    )
    const remotePort = normalizePort(
      input.remotePort,
      type === 'local' ? '远程目标端口' : '本地服务端口'
    )

    const forward: SshPortForward = {
      id: randomUUID(),
      sessionId,
      name: String(input.name || '').trim(),
      type,
      bindAddr,
      bindPort,
      remoteHost,
      remotePort,
      status: 'stopped',
      error: '',
      createdAt: Date.now(),
      activeConns: 0,
      totalConns: 0,
      bytesSent: 0,
      bytesRecv: 0
    }

    session.portForwards.set(forward.id, forward)
    this.emitPortForwardStatus(session)
    return cloneForward(forward)
  }

  async startPortForward(sessionId: string, forwardId: string): Promise<SshActionResult> {
    const session = this.getSession(sessionId)
    const forward = this.getForward(session, forwardId)

    if (forward.status === 'running') return { success: true }

    try {
      const state: PortForwardState = {
        sockets: new Set(),
        activeConns: 0,
        totalConns: 0,
        bytesSent: forward.bytesSent || 0,
        bytesRecv: forward.bytesRecv || 0
      }

      if (forward.type === 'local') {
        await this.startLocalPortForward(session, forward, state)
      } else {
        await this.startRemotePortForward(session, forward, state)
      }

      session.portForwardStates.set(forward.id, state)
      forward.status = 'running'
      forward.error = ''
      this.emitPortForwardStatus(session)
      return { success: true }
    } catch (error) {
      forward.status = 'error'
      forward.error = toForwardError(error)
      this.emitPortForwardStatus(session)
      throw new Error(forward.error)
    }
  }

  async stopPortForward(sessionId: string, forwardId: string): Promise<SshActionResult> {
    const session = this.getSession(sessionId)
    const forward = this.getForward(session, forwardId)
    await this.stopPortForwardInternal(session, forward, false)
    this.emitPortForwardStatus(session)
    return { success: true }
  }

  async removePortForward(sessionId: string, forwardId: string): Promise<SshActionResult> {
    const session = this.getSession(sessionId)
    const forward = this.getForward(session, forwardId)
    await this.stopPortForwardInternal(session, forward, true)
    session.portForwards.delete(forwardId)
    session.portForwardStates.delete(forwardId)
    this.emitPortForwardStatus(session)
    return { success: true }
  }

  disconnect(sessionId: string): SshActionResult {
    const session = this.sessions.get(sessionId)
    if (!session) return { success: true }
    this.stopAllPortForwards(session)
    this.sessions.delete(sessionId)
    session.sftp?.end()
    session.shell.end()
    session.client.end()
    this.emit(session.window, 'ssh:closed', { sessionId, reason: '已断开连接' })
    return { success: true }
  }

  disconnectByWindow(window: BrowserWindow): void {
    Array.from(this.sessions.values()).forEach((session) => {
      if (session.window === window) {
        this.disconnect(session.id)
      }
    })
  }

  disconnectAll(): void {
    Array.from(this.sessions.keys()).forEach((sessionId) => this.disconnect(sessionId))
  }

  private async detectFirewallType(sessionId: string): Promise<string> {
    const ufw = await this.exec(sessionId, 'command -v ufw 2>/dev/null || true')
    if (ufw.trim()) return 'ufw'

    const firewalld = await this.exec(sessionId, 'command -v firewall-cmd 2>/dev/null || true')
    if (firewalld.trim()) return 'firewalld'

    const iptables = await this.exec(sessionId, 'command -v iptables 2>/dev/null || true')
    if (iptables.trim()) return 'iptables'

    return 'unknown'
  }

  private async loadIptablesFirewall(sessionId: string): Promise<SshFirewallInfo> {
    const chains = ['INPUT', 'OUTPUT', 'FORWARD']
    let rawOutput = ''
    const rules: SshFirewallRule[] = []

    for (const chain of chains) {
      const chainOutput = await this.exec(
        sessionId,
        `iptables -L ${chain} -n -v --line-numbers 2>/dev/null || true`
      )
      rawOutput += `${chainOutput}\n\n`
      rules.push(...parseIptablesChain(chain, chainOutput))
    }

    return {
      type: 'iptables',
      status: rules.length > 0 ? 'active' : 'inactive',
      rules,
      rawOutput: rawOutput.trim(),
      chains
    }
  }

  private async loadFirewalldFirewall(sessionId: string): Promise<SshFirewallInfo> {
    const state = await this.exec(sessionId, 'firewall-cmd --state 2>/dev/null || true')
    const defaultZone = await this.exec(
      sessionId,
      'firewall-cmd --get-default-zone 2>/dev/null || true'
    )
    const zonesOutput = await this.exec(sessionId, 'firewall-cmd --get-zones 2>/dev/null || true')
    const chains = zonesOutput.trim()
      ? zonesOutput.trim().split(/\s+/)
      : [defaultZone.trim() || 'public']
    const zone = defaultZone.trim() || chains[0] || 'public'
    const rawOutput = await this.exec(
      sessionId,
      `firewall-cmd --zone=${zone} --list-all 2>/dev/null || true`
    )
    const portsOutput = await this.exec(
      sessionId,
      `firewall-cmd --zone=${zone} --list-ports 2>/dev/null || true`
    )
    const servicesOutput = await this.exec(
      sessionId,
      `firewall-cmd --zone=${zone} --list-services 2>/dev/null || true`
    )
    const rules: SshFirewallRule[] = []

    portsOutput
      .split(/\s+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .forEach((item) => {
        const parts = item.split('/')
        rules.push({
          index: rules.length + 1,
          chain: zone,
          target: 'allow',
          protocol: parts[1] || 'tcp',
          source: '',
          dest: '',
          port: parts[0] || item,
          comment: '',
          raw: item
        })
      })

    servicesOutput
      .split(/\s+/)
      .map((item) => item.trim())
      .filter(Boolean)
      .forEach((service) => {
        rules.push({
          index: rules.length + 1,
          chain: zone,
          target: 'allow',
          protocol: 'service',
          source: '',
          dest: '',
          port: service,
          comment: '',
          raw: service
        })
      })

    return {
      type: 'firewalld',
      status: state.trim() === 'running' ? 'active' : 'inactive',
      rules,
      rawOutput,
      chains
    }
  }

  private async loadUfwFirewall(sessionId: string): Promise<SshFirewallInfo> {
    const rawOutput = await this.exec(sessionId, 'ufw status numbered 2>/dev/null || true')
    return {
      type: 'ufw',
      status: rawOutput.includes('Status: active') ? 'active' : 'inactive',
      rules: parseUfwRules(rawOutput),
      rawOutput,
      chains: ['IN', 'OUT']
    }
  }

  private getGuardianUnitName(name: string): string {
    return `${GUARDIAN_SERVICE_PREFIX}${sanitizeGuardianName(name)}.service`
  }

  private async getGuardianDetails(
    sessionId: string,
    unit: string,
    name: string
  ): Promise<SshGuardianProcess> {
    const showOutput = await this.exec(
      sessionId,
      `systemctl show ${unit} --property=ActiveState,MainPID,NRestarts,Restart,WorkingDirectory --no-pager 2>/dev/null || true`
    )
    const properties = new Map(
      showOutput
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const index = line.indexOf('=')
          return index === -1 ? [line, ''] : [line.slice(0, index), line.slice(index + 1)]
        })
    )
    const servicePath = `/etc/systemd/system/${unit}`
    const commandLine = await this.exec(
      sessionId,
      `grep '^ExecStart=' ${servicePath} 2>/dev/null | head -1 | sed 's/^ExecStart=//' || true`
    )
    const createdAtOutput = await this.exec(
      sessionId,
      `stat -c %Y ${servicePath} 2>/dev/null || echo 0`
    )
    const command = this.unwrapGuardianCommand(commandLine.trim())

    return {
      id: name,
      name,
      command,
      workDir: properties.get('WorkingDirectory') || '',
      status: normalizeGuardianStatus(properties.get('ActiveState') || ''),
      pid: parseNumber(properties.get('MainPID')),
      autoRestart: (properties.get('Restart') || 'no') !== 'no',
      logPath: `journalctl -u ${unit}`,
      createdAt: parseNumber(createdAtOutput) * 1000,
      restarts: parseNumber(properties.get('NRestarts'))
    }
  }

  private unwrapGuardianCommand(command: string): string {
    const prefix = '/bin/sh -c '
    if (!command.startsWith(prefix)) return command
    const value = command.slice(prefix.length).trim()
    if (value.startsWith("'") && value.endsWith("'")) {
      return value.slice(1, -1).replace(/'\\''/g, "'")
    }
    return value
  }

  private getSession(sessionId: string): SshSession {
    const session = this.sessions.get(sessionId)
    if (!session) throw new Error('SSH 会话不存在或已断开')
    return session
  }

  private getForward(session: SshSession, forwardId: string): SshPortForward {
    const forward = session.portForwards.get(forwardId)
    if (!forward) throw new Error('端口转发规则不存在')
    return forward
  }

  private getForwardWithStats(session: SshSession, forwardId: string): SshPortForward | null {
    const forward = session.portForwards.get(forwardId)
    if (!forward) return null
    const state = session.portForwardStates.get(forwardId)
    if (!state) return forward
    forward.activeConns = state.activeConns
    forward.totalConns = state.totalConns
    forward.bytesSent = state.bytesSent
    forward.bytesRecv = state.bytesRecv
    return forward
  }

  private emitPortForwardStatus(session: SshSession): void {
    this.emit(session.window, 'ssh:port-forward-status', {
      sessionId: session.id,
      forwards: this.listPortForwardsBySession(session)
    })
  }

  private async startLocalPortForward(
    session: SshSession,
    forward: SshPortForward,
    state: PortForwardState
  ): Promise<void> {
    const server = createServer((localSocket) => {
      const remoteSocket = session.client.forwardOut(
        localSocket.remoteAddress || '127.0.0.1',
        localSocket.remotePort || 0,
        forward.remoteHost,
        forward.remotePort,
        (error, channel) => {
          if (error) {
            localSocket.destroy()
            return
          }
          this.pipeForwardSockets(session, forward, state, localSocket, channel)
        }
      )

      if (!remoteSocket) {
        localSocket.destroy()
      }
    })

    state.server = server

    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        server.off('error', onError)
        server.off('listening', onListening)
      }
      const onError = (error: Error) => {
        cleanup()
        reject(error)
      }
      const onListening = () => {
        cleanup()
        const address = server.address()
        if (typeof address === 'object' && address?.port) {
          forward.bindPort = address.port
        }
        resolve()
      }

      server.once('error', onError)
      server.once('listening', onListening)
      server.listen(forward.bindPort, forward.bindAddr)
    })
  }

  private async startRemotePortForward(
    session: SshSession,
    forward: SshPortForward,
    state: PortForwardState
  ): Promise<void> {
    this.ensureRemotePortForwardListener(session)

    await new Promise<void>((resolve, reject) => {
      session.client.forwardIn(forward.bindAddr, forward.bindPort, (error, port) => {
        if (error) {
          reject(error)
          return
        }
        if (port) forward.bindPort = port
        resolve()
      })
    })

    session.portForwardStates.set(forward.id, state)
  }

  private ensureRemotePortForwardListener(session: SshSession): void {
    if (session.remoteForwardListenerReady) return
    session.remoteForwardListenerReady = true

    session.client.on('tcp connection', (details, accept, reject) => {
      const forward = Array.from(session.portForwards.values()).find(
        (item) =>
          item.type === 'remote' &&
          item.status === 'running' &&
          item.bindPort === details.destPort &&
          (item.bindAddr === details.destIP ||
            item.bindAddr === '0.0.0.0' ||
            details.destIP === '0.0.0.0')
      )

      if (!forward) {
        reject()
        return
      }

      const state = session.portForwardStates.get(forward.id)
      if (!state) {
        reject()
        return
      }

      const remoteChannel = accept()
      const localSocket = connectTcp(forward.remotePort, forward.remoteHost)
      localSocket.once('connect', () => {
        this.pipeForwardSockets(session, forward, state, remoteChannel, localSocket)
      })
      localSocket.once('error', () => {
        remoteChannel.destroy()
      })
    })
  }

  private pipeForwardSockets(
    session: SshSession,
    forward: SshPortForward,
    state: PortForwardState,
    source: Socket | ClientChannel,
    target: Socket | ClientChannel
  ): void {
    state.activeConns += 1
    state.totalConns += 1
    state.sockets.add(source as Socket)
    state.sockets.add(target as Socket)
    this.emitPortForwardStatus(session)

    let closed = false
    const cleanup = () => {
      if (closed) return
      closed = true
      state.activeConns = Math.max(0, state.activeConns - 1)
      state.sockets.delete(source as Socket)
      state.sockets.delete(target as Socket)
      source.destroy()
      target.destroy()
      this.getForwardWithStats(session, forward.id)
      this.emitPortForwardStatus(session)
    }

    source.on('data', (chunk: Buffer) => {
      state.bytesSent += chunk.length
    })
    target.on('data', (chunk: Buffer) => {
      state.bytesRecv += chunk.length
    })

    source.once('close', cleanup)
    target.once('close', cleanup)
    source.once('error', cleanup)
    target.once('error', cleanup)

    source.pipe(target)
    target.pipe(source)
  }

  private async stopPortForwardInternal(
    session: SshSession,
    forward: SshPortForward,
    remove: boolean
  ): Promise<void> {
    const state = session.portForwardStates.get(forward.id)

    if (state) {
      forward.activeConns = state.activeConns
      forward.totalConns = state.totalConns
      forward.bytesSent = state.bytesSent
      forward.bytesRecv = state.bytesRecv
      state.sockets.forEach((socket) => socket.destroy())
      state.sockets.clear()
      if (state.server) {
        await new Promise<void>((resolve) => {
          state.server?.close(() => resolve())
        })
      }
    }

    if (forward.type === 'remote' && forward.status === 'running') {
      await new Promise<void>((resolve) => {
        session.client.unforwardIn(forward.bindAddr, forward.bindPort, () => resolve())
      })
    }

    session.portForwardStates.delete(forward.id)
    if (!remove) {
      forward.activeConns = 0
      forward.status = 'stopped'
      forward.error = ''
    }
  }

  private stopAllPortForwards(session: SshSession): void {
    Array.from(session.portForwards.values()).forEach((forward) => {
      void this.stopPortForwardInternal(session, forward, true)
    })
    session.portForwards.clear()
    session.portForwardStates.clear()
  }

  private async exec(sessionId: string, command: string): Promise<string> {
    const result = await this.execDetailed(sessionId, command, {
      timeoutMs: 30000,
      maxOutputBytes: 256 * 1024
    })
    if (!result.success && result.stderr.trim()) {
      throw new Error(result.stderr.trim())
    }
    return result.stdout.trim()
  }

  private async execDetailed(
    sessionId: string,
    command: string,
    options: { timeoutMs: number; maxOutputBytes: number }
  ): Promise<Omit<SshCommandExecResult, 'command' | 'durationMs'>> {
    const session = this.getSession(sessionId)

    return await new Promise((resolve, reject) => {
      let stdout = ''
      let stderr = ''
      let outputTruncated = false
      let timedOut = false
      let settled = false

      const appendLimited = (current: string, data: Buffer) => {
        if (Buffer.byteLength(current, 'utf8') >= options.maxOutputBytes) {
          outputTruncated = true
          return current
        }
        const next = current + data.toString('utf8')
        if (Buffer.byteLength(next, 'utf8') <= options.maxOutputBytes) return next
        outputTruncated = true
        return next.slice(0, options.maxOutputBytes)
      }

      session.client.exec(command, (error, stream) => {
        if (error) {
          reject(new Error(toFriendlyError(error)))
          return
        }

        const timeout = setTimeout(() => {
          timedOut = true
          stream.close()
        }, options.timeoutMs)

        stream.on('data', (data: Buffer) => {
          stdout = appendLimited(stdout, data)
        })
        stream.stderr.on('data', (data: Buffer) => {
          stderr = appendLimited(stderr, data)
        })
        stream.on('close', (code: number | null, signal: string | null) => {
          if (settled) return
          settled = true
          clearTimeout(timeout)
          resolve({
            success: !timedOut && (!code || code === 0),
            stdout,
            stderr,
            output: `${stdout}${stderr ? `\n${stderr}` : ''}`.trim(),
            exitCode: code,
            signal,
            timedOut,
            outputTruncated
          })
        })
      })
    })
  }

  private async execCommandInVisibleShell(
    session: SshSession,
    command: string,
    timeoutMs: number
  ): Promise<SshCommandExecResult> {
    const trimmed = String(command || '').trim()
    if (!trimmed) throw new Error('命令不能为空')

    const safeTimeout = Math.min(120000, Math.max(1000, Math.floor(Number(timeoutMs) || 30000)))
    const marker = `__NUIST_SSH_AI_DONE_${randomUUID().replace(/-/g, '')}__`
    const markerPattern = new RegExp(`(?:\\r?\\n)?${marker}:\\d*\\r?\\n?`, 'g')
    const markerCommandPattern = new RegExp(
      `__nuist_ai_exi[tz]=\\$\\?;\\s*echo\\s+${marker}:\\$__nuist_ai_exi[tz]\\r?\\n?`,
      'g'
    )
    const startedAt = Date.now()
    let output = ''
    let outputTruncated = false
    let timedOut = false
    let exitCode: number | null = null
    const maxOutputBytes = 128 * 1024

    const appendLimited = (text: string) => {
      if (Buffer.byteLength(output, 'utf8') >= maxOutputBytes) {
        outputTruncated = true
        return
      }
      const next = output + text
      if (Buffer.byteLength(next, 'utf8') <= maxOutputBytes) {
        output = next
        return
      }
      outputTruncated = true
      output = next.slice(0, maxOutputBytes)
    }

    return await new Promise((resolve) => {
      let settled = false
      const cleanup = () => {
        clearTimeout(timeout)
        session.shell.off('data', handleData)
        session.hiddenOutputPatterns = session.hiddenOutputPatterns.filter(
          (pattern) => pattern !== markerPattern && pattern !== markerCommandPattern
        )
      }
      const finish = () => {
        if (settled) return
        settled = true
        cleanup()
        const cleaned = cleanVisibleCommandOutput(
          output.replace(markerCommandPattern, '').replace(new RegExp(`${marker}:\\d*`, 'g'), ''),
          trimmed
        )
        resolve({
          success: !timedOut && (exitCode === null || exitCode === 0),
          command: trimmed,
          stdout: cleaned,
          stderr: '',
          output: cleaned,
          exitCode,
          signal: null,
          durationMs: Date.now() - startedAt,
          timedOut,
          outputTruncated
        })
      }
      const handleData = (data: Buffer) => {
        const text = data.toString('utf8')
        appendLimited(text)
        const match = output.match(new RegExp(`${marker}:(\\d+)`))
        if (match) {
          exitCode = Number(match[1])
          finish()
        }
      }
      const timeout = setTimeout(() => {
        timedOut = true
        finish()
      }, safeTimeout)

      session.shell.on('data', handleData)
      session.hiddenOutputPatterns.push(markerPattern)
      session.hiddenOutputPatterns.push(markerCommandPattern)
      session.shell.write(`${trimmed}\n__nuist_ai_exit=$?; echo ${marker}:$__nuist_ai_exit\n`)
    })
  }

  private emitVisibleShellData(session: SshSession, data: string): void {
    let visibleData = data
      .replace(SSH_AI_DONE_COMMAND_PATTERN, '')
      .replace(SSH_AI_DONE_MARKER_PATTERN, '')
    for (const pattern of session.hiddenOutputPatterns) {
      visibleData = visibleData.replace(pattern, '')
    }
    if (!visibleData) return
    this.emit(session.window, 'ssh:data', { sessionId: session.id, data: visibleData })
  }

  private closeSession(sessionId: string, reason: string): void {
    const session = this.sessions.get(sessionId)
    if (!session) return
    this.stopAllPortForwards(session)
    this.sessions.delete(sessionId)
    session.sftp?.end()
    this.emit(session.window, 'ssh:closed', { sessionId, reason })
  }

  private async getSftp(session: SshSession): Promise<SFTPWrapper> {
    if (session.sftp) return session.sftp
    if (session.sftpPromise) return await session.sftpPromise

    session.sftpPromise = new Promise((resolve, reject) => {
      session.client.sftp((error, sftp) => {
        if (error) {
          session.sftpPromise = undefined
          reject(new Error(toFriendlyError(error)))
          return
        }

        session.sftp = sftp
        session.sftpPromise = undefined
        sftp.on('close', () => {
          if (this.sessions.get(session.id) === session) {
            session.sftp = undefined
          }
        })
        resolve(sftp)
      })
    })

    return await session.sftpPromise
  }

  private async sftpReadDir(sftp: SFTPWrapper, remotePath: string): Promise<FileEntryWithStats[]> {
    return await new Promise((resolve, reject) => {
      sftp.readdir(remotePath, (error, list) => {
        if (error) {
          reject(new Error(toFriendlyError(error)))
          return
        }
        resolve(list || [])
      })
    })
  }

  private async sftpLstat(sftp: SFTPWrapper, remotePath: string): Promise<Stats> {
    return await new Promise((resolve, reject) => {
      sftp.lstat(remotePath, (error, stats) => {
        if (error) {
          reject(new Error(toFriendlyError(error)))
          return
        }
        resolve(stats)
      })
    })
  }

  private async sftpReadFile(sftp: SFTPWrapper, remotePath: string): Promise<Buffer> {
    return await new Promise((resolve, reject) => {
      sftp.readFile(remotePath, (error, data) => {
        if (error) {
          reject(new Error(toFriendlyError(error)))
          return
        }
        resolve(data)
      })
    })
  }

  private async sftpWriteFile(sftp: SFTPWrapper, remotePath: string, data: Buffer): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      sftp.writeFile(remotePath, data, (error) => {
        if (error) {
          reject(new Error(toFriendlyError(error)))
          return
        }
        resolve()
      })
    })
  }

  private async sftpUnlink(sftp: SFTPWrapper, remotePath: string): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      sftp.unlink(remotePath, (error) => {
        if (error) {
          reject(new Error(toFriendlyError(error)))
          return
        }
        resolve()
      })
    })
  }

  private async sftpRmdir(sftp: SFTPWrapper, remotePath: string): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      sftp.rmdir(remotePath, (error) => {
        if (error) {
          reject(new Error(toFriendlyError(error)))
          return
        }
        resolve()
      })
    })
  }

  private async sftpMkdir(sftp: SFTPWrapper, remotePath: string): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      sftp.mkdir(remotePath, (error) => {
        if (error) {
          reject(new Error(toFriendlyError(error)))
          return
        }
        resolve()
      })
    })
  }

  private async sftpRename(sftp: SFTPWrapper, oldPath: string, newPath: string): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      sftp.rename(oldPath, newPath, (error) => {
        if (error) {
          reject(new Error(toFriendlyError(error)))
          return
        }
        resolve()
      })
    })
  }

  private async removePathRecursive(sftp: SFTPWrapper, remotePath: string): Promise<void> {
    const stats = await this.sftpLstat(sftp, remotePath)

    if (!stats.isDirectory() || stats.isSymbolicLink()) {
      await this.sftpUnlink(sftp, remotePath)
      return
    }

    const children = await this.sftpReadDir(sftp, remotePath)
    for (const child of children) {
      if (child.filename === '.' || child.filename === '..') continue
      await this.removePathRecursive(sftp, joinRemotePath(remotePath, child.filename))
    }
    await this.sftpRmdir(sftp, remotePath)
  }

  private emit(window: BrowserWindow, channel: string, payload: unknown): void {
    if (!window.isDestroyed()) {
      window.webContents.send(channel, payload)
    }
  }
}

export const sshSessionManager = new SshSessionManager()
