import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  loginSuccess: () => ipcRenderer.send('login-success'),
  silentLoginSuccess: () => ipcRenderer.send('silent-login-success'),
  closeSplash: () => ipcRenderer.send('close-splash'),
  logout: () => ipcRenderer.send('logout'),
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),
  mainLayoutReady: () => ipcRenderer.send('main-layout-ready'),
  pinWindow: () => ipcRenderer.invoke('window-pin'),
  navigateMain: (path: string) => ipcRenderer.send('navigate-main', path),
  onNavigateMain: (callback: (path: string) => void) => {
    ipcRenderer.on('main-navigate', (_event, path) => callback(path))
  },
  removeNavigateMainListeners: () => {
    ipcRenderer.removeAllListeners('main-navigate')
  },
  openPdfReader: (pdfUrl: string, title?: string, paperId?: string, convId?: string) =>
    ipcRenderer.send('open-pdf-reader', pdfUrl, title, paperId, convId),
  openPdfReaderWithOptions: (params: {
    pdfUrl: string
    title?: string
    paperId?: string
    convId?: string
    messageId?: string
  }) =>
    ipcRenderer.send(
      'open-pdf-reader',
      params.pdfUrl,
      params.title,
      params.paperId,
      params.convId,
      params.messageId
    ),
  openNoteEditor: (notebookId: string, noteId?: string, convId?: string) =>
    ipcRenderer.send('open-note-editor', { notebookId, noteId, convId }),
  openNoteEditorWithOptions: (params: {
    notebookId: string
    noteId?: string
    convId?: string
    messageId?: string
  }) => ipcRenderer.send('open-note-editor', params),
  openLatexEditor: (params: { projectId: string }) => ipcRenderer.send('open-latex-editor', params),
  updateMaxInstances: (type: string, count: number) =>
    ipcRenderer.invoke('update-max-instances', type, count),
  openDownloadWindow: (url?: string, name?: string) =>
    ipcRenderer.send('open-download-window', url, name),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  openAiAssistant: (convId?: string) => ipcRenderer.send('open-ai-assistant', convId),
  openAiAssistantWithOptions: (params: { convId?: string; messageId?: string }) =>
    ipcRenderer.send('open-ai-assistant', params),
  onAiAssistantOpenParams: (callback: (params: Record<string, string>) => void) => {
    ipcRenderer.on('ai-assistant-open-params', (_event, params) => callback(params))
  },
  removeAiAssistantOpenParamsListeners: () => {
    ipcRenderer.removeAllListeners('ai-assistant-open-params')
  },
  openChat: (params?: { targetId?: string; targetName?: string; share?: unknown }) =>
    ipcRenderer.send('open-chat', params),
  onChatOpenParams: (callback: (params: Record<string, string>) => void) => {
    ipcRenderer.on('chat-open-params', (_event, params) => callback(params))
  },
  removeChatOpenParamsListeners: () => {
    ipcRenderer.removeAllListeners('chat-open-params')
  },
  getPendingChatShare: (shareId: string) => ipcRenderer.invoke('chat-share:get-pending', shareId),
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  readDirectory: (dirPath: string) => ipcRenderer.invoke('read-directory', dirPath),
  createFile: (filePath: string) => ipcRenderer.invoke('create-file', filePath),
  createDirectory: (dirPath: string) => ipcRenderer.invoke('create-directory', dirPath),
  renameFile: (oldPath: string, newPath: string) =>
    ipcRenderer.invoke('rename-file', oldPath, newPath),
  deleteFile: (targetPath: string) => ipcRenderer.invoke('delete-file', targetPath),
  fileExists: (filePath: string) => ipcRenderer.invoke('file-exists', filePath),
  getPendingDownloadUrl: () => ipcRenderer.invoke('get-pending-download-url'),
  getPendingDownloadName: () => ipcRenderer.invoke('get-pending-download-name'),
  getDirectorySize: (dirPath: string) => ipcRenderer.invoke('get-directory-size', dirPath),
  startDownload: (url: string, name: string, recordId: string, scope?: 'default' | 'chat') =>
    ipcRenderer.send('start-download', { url, name, recordId, scope }),
  getDownloadPath: () => ipcRenderer.invoke('get-download-path'),
  setDownloadPath: (path: string) => ipcRenderer.invoke('set-download-path', path),
  selectDownloadPath: () => ipcRenderer.invoke('select-download-path'),
  openDownloadFolder: (filePath: string) => ipcRenderer.invoke('open-download-folder', filePath),
  deleteDownloadFile: (filePath: string) => ipcRenderer.invoke('delete-download-file', filePath),
  onDownloadStarted: (
    callback: (data: { name: string; recordId: string; url?: string }) => void
  ) => {
    ipcRenderer.on('download-started', (_event, data) => callback(data))
  },
  onDownloadProgress: (
    callback: (data: {
      recordId: string
      progress: number
      receivedBytes: number
      totalBytes: number
    }) => void
  ) => {
    ipcRenderer.on('download-progress', (_event, data) => callback(data))
  },
  onDownloadComplete: (callback: (data: { recordId: string; filePath: string }) => void) => {
    ipcRenderer.on('download-complete', (_event, data) => callback(data))
  },
  onDownloadError: (callback: (data: { recordId: string; error: string }) => void) => {
    ipcRenderer.on('download-error', (_event, data) => callback(data))
  },
  onNewDownloadUrl: (callback: (url: string) => void) => {
    ipcRenderer.on('new-download-url', (_event, url) => callback(url))
  },
  onNewDownloadName: (callback: (name: string) => void) => {
    ipcRenderer.on('new-download-name', (_event, name) => callback(name))
  },
  removeDownloadListeners: () => {
    ipcRenderer.removeAllListeners('download-started')
    ipcRenderer.removeAllListeners('download-progress')
    ipcRenderer.removeAllListeners('download-complete')
    ipcRenderer.removeAllListeners('download-error')
    ipcRenderer.removeAllListeners('new-download-url')
    ipcRenderer.removeAllListeners('new-download-name')
  },
  getTheme: () => ipcRenderer.invoke('get-theme'),
  setTheme: (themeMode: 'auto' | 'light' | 'dark') => ipcRenderer.send('set-theme', themeMode),
  onWindowResizing: (callback: () => void) => {
    ipcRenderer.on('window-resizing', () => callback())
  },
  onWindowResized: (callback: () => void) => {
    ipcRenderer.on('window-resized', () => callback())
  },
  removeResizeListeners: () => {
    ipcRenderer.removeAllListeners('window-resizing')
    ipcRenderer.removeAllListeners('window-resized')
  },
  saveCredentials: (username: string, password: string) =>
    ipcRenderer.invoke('save-credentials', username, password),
  loadCredentials: () => ipcRenderer.invoke('load-credentials'),
  clearCredentials: () => ipcRenderer.invoke('clear-credentials'),
  opencodeStatus: (port?: number) => ipcRenderer.invoke('opencode:status', port),
  opencodeStartService: (port?: number) => ipcRenderer.invoke('opencode:start-service', port),
  opencodeNetworkDiagnostics: (port?: number) =>
    ipcRenderer.invoke('opencode:network-diagnostics', port),
  opencodeRelayStart: (options: {
    backendUrl: string
    token: string
    deviceId?: string
    opencodeUrl?: string
    opencodePort?: number
  }) => ipcRenderer.invoke('opencode-relay:start', options),
  opencodeRelayStop: () => ipcRenderer.invoke('opencode-relay:stop'),
  opencodeRelayStatus: () => ipcRenderer.invoke('opencode-relay:status'),
  agentStatus: () => ipcRenderer.invoke('agent:status'),
  agentStart: () => ipcRenderer.invoke('agent:start'),
  agentStop: () => ipcRenderer.invoke('agent:stop'),
  agentRestart: () => ipcRenderer.invoke('agent:restart'),
  agentHealth: () => ipcRenderer.invoke('agent:health'),
  agentOpenPath: (filePath: string) => ipcRenderer.invoke('agent:open-path', filePath),
  agentProvider: () => ipcRenderer.invoke('agent:provider'),
  agentProviderBalance: () => ipcRenderer.invoke('agent:provider-balance'),
  agentConfigureProvider: (config: {
    name?: string
    apiKey?: string
    baseUrl?: string
    model?: string
  }) => ipcRenderer.invoke('agent:configure-provider', config),
  agentConfigureSavedProvider: () => ipcRenderer.invoke('agent:configure-saved-provider'),
  agentClearProviderConfig: () => ipcRenderer.invoke('agent:clear-provider-config'),
  agentTools: () => ipcRenderer.invoke('agent:tools'),
  agentSkills: (workspace?: string) => ipcRenderer.invoke('agent:skills', workspace),
  agentSkill: (name: string, workspace?: string) => ipcRenderer.invoke('agent:skill', name, workspace),
  agentAgents: (workspace?: string) => ipcRenderer.invoke('agent:agents', workspace),
  agentAgent: (name: string, workspace?: string) => ipcRenderer.invoke('agent:agent', name, workspace),
  agentSaveAgent: (payload: unknown) => ipcRenderer.invoke('agent:save-agent', payload),
  agentDeleteAgent: (name: string) => ipcRenderer.invoke('agent:delete-agent', name),
  agentExportAgent: (name: string, format: 'json' | 'md') =>
    ipcRenderer.invoke('agent:export-agent', name, format),
  agentDoctor: () => ipcRenderer.invoke('agent:doctor'),
  agentTaskJobs: (status?: string) => ipcRenderer.invoke('agent:task-jobs', status),
  agentTaskJob: (jobId: string) => ipcRenderer.invoke('agent:task-job', jobId),
  agentCancelTaskJob: (jobId: string, reason?: string) =>
    ipcRenderer.invoke('agent:task-job-cancel', jobId, reason),
  agentWaitTaskJob: (jobId: string, timeoutMs?: number) =>
    ipcRenderer.invoke('agent:task-job-wait', jobId, timeoutMs),
  agentConversations: () => ipcRenderer.invoke('agent:conversations'),
  agentConversationHistory: (conversationId: string) =>
    ipcRenderer.invoke('agent:conversation-history', conversationId),
  agentMemoryList: (workspace?: string) => ipcRenderer.invoke('agent:memory-list', workspace),
  agentMemoryRead: (docId: string, workspace?: string) =>
    ipcRenderer.invoke('agent:memory-read', docId, workspace),
  agentMemoryWrite: (docId: string, body: string, workspace?: string) =>
    ipcRenderer.invoke('agent:memory-write', docId, body, workspace),
  agentMemoryQuickAdd: (payload: unknown) => ipcRenderer.invoke('agent:memory-quick-add', payload),
  agentListProviders: () => ipcRenderer.invoke('agent:provider-list'),
  agentCreateProvider: (payload: unknown) => ipcRenderer.invoke('agent:provider-create', payload),
  agentUpdateProvider: (providerId: string, payload: unknown) =>
    ipcRenderer.invoke('agent:provider-update', providerId, payload),
  agentDeleteProvider: (providerId: string) => ipcRenderer.invoke('agent:provider-delete', providerId),
  agentListApiKeys: (params?: unknown) => ipcRenderer.invoke('agent:key-list', params),
  agentCreateApiKey: (payload: unknown) => ipcRenderer.invoke('agent:key-create', payload),
  agentUpdateApiKey: (keyId: string, payload: unknown) =>
    ipcRenderer.invoke('agent:key-update', keyId, payload),
  agentDeleteApiKey: (keyId: string) => ipcRenderer.invoke('agent:key-delete', keyId),
  agentSetDefaultApiKey: (keyId: string) => ipcRenderer.invoke('agent:key-set-default', keyId),
  loadLocalChatMessages: (userId: string, conversationId: string) =>
    ipcRenderer.invoke('chat-local:load-messages', userId, conversationId),
  saveLocalChatMessages: (
    userId: string,
    payload: {
      conversationId: string
      messages: unknown[]
      syncedAt?: string
    }
  ) => ipcRenderer.invoke('chat-local:save-messages', userId, payload),
  upsertLocalChatMessage: (userId: string, message: unknown) =>
    ipcRenderer.invoke('chat-local:upsert-message', userId, message),
  listLocalAiConversations: (userId: string, params?: unknown) =>
    ipcRenderer.invoke('ai-local:list-conversations', userId, params),
  createLocalAiConversation: (userId: string, payload: unknown) =>
    ipcRenderer.invoke('ai-local:create-conversation', userId, payload),
  updateLocalAiConversationTitle: (userId: string, conversationId: string, title: string) =>
    ipcRenderer.invoke('ai-local:update-conversation-title', userId, conversationId, title),
  deleteLocalAiConversation: (userId: string, conversationId: string) =>
    ipcRenderer.invoke('ai-local:delete-conversation', userId, conversationId),
  listLocalAiMessages: (userId: string, conversationId: string) =>
    ipcRenderer.invoke('ai-local:list-messages', userId, conversationId),
  saveLocalAiMessages: (userId: string, conversationId: string, messages: unknown[]) =>
    ipcRenderer.invoke('ai-local:save-messages', userId, conversationId, messages),
  upsertLocalAiMessage: (userId: string, message: unknown) =>
    ipcRenderer.invoke('ai-local:upsert-message', userId, message),
  deleteLocalAiMessage: (userId: string, conversationId: string, messageId: string) =>
    ipcRenderer.invoke('ai-local:delete-message', userId, conversationId, messageId),
  listLocalAiEvents: (userId: string, conversationId: string) =>
    ipcRenderer.invoke('ai-local:list-events', userId, conversationId),
  saveLocalAiEvents: (userId: string, conversationId: string, events: unknown[]) =>
    ipcRenderer.invoke('ai-local:save-events', userId, conversationId, events),
  appendLocalAiEvent: (userId: string, event: unknown) =>
    ipcRenderer.invoke('ai-local:append-event', userId, event),
  exportLocalAiConversationMarkdown: (payload: { name: string; content: string }) =>
    ipcRenderer.invoke('ai-local:export-conversation-markdown', payload)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
