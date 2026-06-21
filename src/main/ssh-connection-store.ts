import { app, safeStorage } from 'electron'
import { randomUUID } from 'crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import type { SshConnectionConfig } from './ssh-session-manager'

export interface SshConnectionRecord {
  id: string
  name: string
  host: string
  port: number
  username: string
  password?: string
  privateKey?: string
  passphrase?: string
  timeout: number
  saved: boolean
  createdAt: string
  updatedAt: string
  lastConnectedAt?: string
}

interface StoredSshConnectionRecord extends Omit<
  SshConnectionRecord,
  'password' | 'privateKey' | 'passphrase'
> {
  password?: string
  privateKey?: string
  passphrase?: string
  encrypted?: boolean
}

const STORE_VERSION = 1
const DEFAULT_PORT = 22
const DEFAULT_TIMEOUT_SECONDS = 30

function canEncrypt(): boolean {
  return safeStorage.isEncryptionAvailable()
}

function encryptSecret(value?: string): string | undefined {
  if (!value || !canEncrypt()) return undefined
  return safeStorage.encryptString(value).toString('base64')
}

function decryptSecret(value?: string, encrypted?: boolean): string | undefined {
  if (!value) return undefined
  if (!encrypted) return value
  if (!canEncrypt()) return undefined

  try {
    return safeStorage.decryptString(Buffer.from(value, 'base64'))
  } catch (error) {
    console.warn('[SshConnectionStore] 解密连接敏感字段失败:', error)
    return undefined
  }
}

function normalizeConnection(config: SshConnectionConfig): SshConnectionConfig {
  return {
    ...config,
    name: String(config.name || '').trim(),
    host: String(config.host || '').trim(),
    username: String(config.username || '').trim(),
    port: Number(config.port || DEFAULT_PORT),
    timeout: Number(config.timeout || DEFAULT_TIMEOUT_SECONDS)
  }
}

function connectionKey(record: Pick<SshConnectionRecord, 'host' | 'port' | 'username'>): string {
  return `${record.host}:${record.port}:${record.username}`
}

export class SshConnectionStore {
  private readonly storeFile = join(app.getPath('userData'), 'ssh', 'connections.json')

  list(): SshConnectionRecord[] {
    return this.readRecords().sort((a, b) => {
      if (a.saved !== b.saved) return a.saved ? -1 : 1
      const aTime = a.lastConnectedAt || a.updatedAt
      const bTime = b.lastConnectedAt || b.updatedAt
      return bTime.localeCompare(aTime)
    })
  }

  addHistory(config: SshConnectionConfig): SshConnectionRecord {
    const normalized = normalizeConnection(config)
    const records = this.readRecords()
    const now = new Date().toISOString()
    const key = connectionKey({
      host: normalized.host,
      port: normalized.port || DEFAULT_PORT,
      username: normalized.username
    })
    const existing = records.find((record) => connectionKey(record) === key)

    if (existing) {
      const updated: SshConnectionRecord = {
        ...existing,
        ...this.toRecordFields(normalized),
        id: existing.id,
        saved: existing.saved,
        createdAt: existing.createdAt,
        updatedAt: now,
        lastConnectedAt: now
      }
      this.writeRecords(records.map((record) => (record.id === existing.id ? updated : record)))
      return updated
    }

    const record: SshConnectionRecord = {
      id: randomUUID(),
      ...this.toRecordFields(normalized),
      saved: false,
      createdAt: now,
      updatedAt: now,
      lastConnectedAt: now
    }
    this.writeRecords([record, ...records])
    return record
  }

  save(idOrConfig: string | SshConnectionConfig): SshConnectionRecord {
    if (typeof idOrConfig !== 'string') {
      const record = this.addHistory(idOrConfig)
      return this.save(record.id)
    }

    const records = this.readRecords()
    const target = records.find((record) => record.id === idOrConfig)
    if (!target) throw new Error('连接记录不存在')

    const updated = {
      ...target,
      saved: true,
      updatedAt: new Date().toISOString()
    }
    this.writeRecords(records.map((record) => (record.id === idOrConfig ? updated : record)))
    return updated
  }

  update(record: SshConnectionRecord): SshConnectionRecord {
    const records = this.readRecords()
    const target = records.find((item) => item.id === record.id)
    if (!target) throw new Error('连接记录不存在')

    const updated: SshConnectionRecord = {
      ...target,
      ...this.toRecordFields(record),
      id: target.id,
      saved: target.saved,
      createdAt: target.createdAt,
      updatedAt: new Date().toISOString(),
      lastConnectedAt: target.lastConnectedAt
    }
    this.writeRecords(records.map((item) => (item.id === record.id ? updated : item)))
    return updated
  }

  delete(id: string): boolean {
    const records = this.readRecords()
    const nextRecords = records.filter((record) => record.id !== id)
    if (nextRecords.length === records.length) return false
    this.writeRecords(nextRecords)
    return true
  }

  private toRecordFields(
    config: SshConnectionConfig
  ): Omit<SshConnectionRecord, 'id' | 'saved' | 'createdAt' | 'updatedAt' | 'lastConnectedAt'> {
    const normalized = normalizeConnection(config)
    return {
      name: normalized.name || `${normalized.username}@${normalized.host}`,
      host: normalized.host,
      port: normalized.port || DEFAULT_PORT,
      username: normalized.username,
      password: normalized.password || undefined,
      privateKey: normalized.privateKey || undefined,
      passphrase: normalized.passphrase || undefined,
      timeout: normalized.timeout || DEFAULT_TIMEOUT_SECONDS
    }
  }

  private readRecords(): SshConnectionRecord[] {
    if (!existsSync(this.storeFile)) return []

    try {
      const raw = readFileSync(this.storeFile, 'utf8')
      const parsed = JSON.parse(raw) as
        | { records?: StoredSshConnectionRecord[] }
        | StoredSshConnectionRecord[]
      const records = Array.isArray(parsed) ? parsed : parsed.records || []
      return records.map((record) => ({
        ...record,
        password: decryptSecret(record.password, record.encrypted),
        privateKey: decryptSecret(record.privateKey, record.encrypted),
        passphrase: decryptSecret(record.passphrase, record.encrypted)
      }))
    } catch (error) {
      console.warn('[SshConnectionStore] 读取连接记录失败:', error)
      return []
    }
  }

  private writeRecords(records: SshConnectionRecord[]): void {
    mkdirSync(dirname(this.storeFile), { recursive: true })

    const encrypted = canEncrypt()
    const storedRecords: StoredSshConnectionRecord[] = records.map((record) => ({
      ...record,
      password: encrypted ? encryptSecret(record.password) : undefined,
      privateKey: encrypted ? encryptSecret(record.privateKey) : undefined,
      passphrase: encrypted ? encryptSecret(record.passphrase) : undefined,
      encrypted
    }))

    writeFileSync(
      this.storeFile,
      JSON.stringify({ version: STORE_VERSION, records: storedRecords }, null, 2),
      'utf8'
    )
  }
}

export const sshConnectionStore = new SshConnectionStore()
