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
  openLatexEditor: (params: { projectId: string; mode?: string }) =>
    ipcRenderer.send('open-latex-editor', params),
  openSshTool: () => ipcRenderer.send('open-ssh-tool'),
  sshTestConnection: (config: unknown) => ipcRenderer.invoke('ssh:test-connection', config),
  sshConnect: (config: unknown) => ipcRenderer.invoke('ssh:connect', config),
  sshWrite: (sessionId: string, data: string) => ipcRenderer.invoke('ssh:write', sessionId, data),
  sshResize: (sessionId: string, cols: number, rows: number) =>
    ipcRenderer.invoke('ssh:resize', sessionId, cols, rows),
  sshListDirectory: (sessionId: string, remotePath: string) =>
    ipcRenderer.invoke('ssh:list-directory', sessionId, remotePath),
  sshUploadFile: (payload: { sessionId: string; remotePath: string; dataBase64: string }) =>
    ipcRenderer.invoke('ssh:upload-file', payload),
  sshDownloadFile: (sessionId: string, remotePath: string) =>
    ipcRenderer.invoke('ssh:download-file', sessionId, remotePath),
  sshDeletePath: (sessionId: string, remotePath: string) =>
    ipcRenderer.invoke('ssh:delete-path', sessionId, remotePath),
  sshRenamePath: (sessionId: string, oldPath: string, newPath: string) =>
    ipcRenderer.invoke('ssh:rename-path', sessionId, oldPath, newPath),
  sshCreateDirectory: (sessionId: string, remotePath: string) =>
    ipcRenderer.invoke('ssh:create-directory', sessionId, remotePath),
  sshGetMonitorSnapshot: (sessionId: string) =>
    ipcRenderer.invoke('ssh:get-monitor-snapshot', sessionId),
  sshExecCommand: (sessionId: string, command: string, timeoutMs?: number) =>
    ipcRenderer.invoke('ssh:exec-command', sessionId, command, timeoutMs),
  sshExecCommandVisible: (sessionId: string, command: string, timeoutMs?: number) =>
    ipcRenderer.invoke('ssh:exec-command-visible', sessionId, command, timeoutMs),
  sshGetSessionInfo: (sessionId: string) => ipcRenderer.invoke('ssh:get-session-info', sessionId),
  sshReadTextFile: (sessionId: string, remotePath: string, maxBytes?: number) =>
    ipcRenderer.invoke('ssh:read-text-file', sessionId, remotePath, maxBytes),
  sshKillProcess: (sessionId: string, pid: number) =>
    ipcRenderer.invoke('ssh:kill-process', sessionId, pid),
  sshSendProcessSignal: (sessionId: string, pid: number, signal: string) =>
    ipcRenderer.invoke('ssh:send-process-signal', sessionId, pid, signal),
  sshGetFirewallInfo: (sessionId: string) => ipcRenderer.invoke('ssh:get-firewall-info', sessionId),
  sshAddFirewallRule: (sessionId: string, input: unknown) =>
    ipcRenderer.invoke('ssh:add-firewall-rule', sessionId, input),
  sshDeleteFirewallRule: (sessionId: string, input: unknown) =>
    ipcRenderer.invoke('ssh:delete-firewall-rule', sessionId, input),
  sshToggleFirewall: (sessionId: string, enable: boolean) =>
    ipcRenderer.invoke('ssh:toggle-firewall', sessionId, enable),
  sshRunFirewallCommand: (sessionId: string, command: string) =>
    ipcRenderer.invoke('ssh:run-firewall-command', sessionId, command),
  sshListGuardians: (sessionId: string) => ipcRenderer.invoke('ssh:list-guardians', sessionId),
  sshCreateGuardian: (sessionId: string, input: unknown) =>
    ipcRenderer.invoke('ssh:create-guardian', sessionId, input),
  sshStartGuardian: (sessionId: string, name: string) =>
    ipcRenderer.invoke('ssh:start-guardian', sessionId, name),
  sshStopGuardian: (sessionId: string, name: string) =>
    ipcRenderer.invoke('ssh:stop-guardian', sessionId, name),
  sshRestartGuardian: (sessionId: string, name: string) =>
    ipcRenderer.invoke('ssh:restart-guardian', sessionId, name),
  sshDeleteGuardian: (sessionId: string, name: string) =>
    ipcRenderer.invoke('ssh:delete-guardian', sessionId, name),
  sshGetGuardianLogs: (sessionId: string, name: string, lines?: number) =>
    ipcRenderer.invoke('ssh:get-guardian-logs', sessionId, name, lines),
  sshListPortForwards: (sessionId: string) =>
    ipcRenderer.invoke('ssh:list-port-forwards', sessionId),
  sshAddPortForward: (sessionId: string, input: unknown) =>
    ipcRenderer.invoke('ssh:add-port-forward', sessionId, input),
  sshStartPortForward: (sessionId: string, forwardId: string) =>
    ipcRenderer.invoke('ssh:start-port-forward', sessionId, forwardId),
  sshStopPortForward: (sessionId: string, forwardId: string) =>
    ipcRenderer.invoke('ssh:stop-port-forward', sessionId, forwardId),
  sshRemovePortForward: (sessionId: string, forwardId: string) =>
    ipcRenderer.invoke('ssh:remove-port-forward', sessionId, forwardId),
  sshListConnections: () => ipcRenderer.invoke('ssh:list-connections'),
  sshSaveConnection: (idOrConfig: unknown) => ipcRenderer.invoke('ssh:save-connection', idOrConfig),
  sshUpdateConnection: (record: unknown) => ipcRenderer.invoke('ssh:update-connection', record),
  sshDeleteConnection: (id: string) => ipcRenderer.invoke('ssh:delete-connection', id),
  sshDisconnect: (sessionId: string) => ipcRenderer.invoke('ssh:disconnect', sessionId),
  onSshData: (callback: (payload: { sessionId: string; data: string }) => void) => {
    ipcRenderer.on('ssh:data', (_event, payload) => callback(payload))
  },
  onSshError: (callback: (payload: { sessionId: string; error: string }) => void) => {
    ipcRenderer.on('ssh:error', (_event, payload) => callback(payload))
  },
  onSshClosed: (callback: (payload: { sessionId: string; reason: string }) => void) => {
    ipcRenderer.on('ssh:closed', (_event, payload) => callback(payload))
  },
  onSshPortForwardStatus: (
    callback: (payload: { sessionId: string; forwards: unknown[] }) => void
  ) => {
    ipcRenderer.on('ssh:port-forward-status', (_event, payload) => callback(payload))
  },
  removeSshPortForwardListeners: () => {
    ipcRenderer.removeAllListeners('ssh:port-forward-status')
  },
  removeSshListeners: () => {
    ipcRenderer.removeAllListeners('ssh:data')
    ipcRenderer.removeAllListeners('ssh:error')
    ipcRenderer.removeAllListeners('ssh:closed')
    ipcRenderer.removeAllListeners('ssh:port-forward-status')
  },
  updateMaxInstances: (type: string, count: number) =>
    ipcRenderer.invoke('update-max-instances', type, count),
  openDownloadWindow: (url?: string, name?: string) =>
    ipcRenderer.send('open-download-window', url, name),
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  openAiAssistant: (convId?: string) => ipcRenderer.send('open-ai-assistant', convId),
  openAiAssistantWithOptions: (params: { convId?: string; messageId?: string }) =>
    ipcRenderer.send('open-ai-assistant', params),
  openAiDebugWindow: () => ipcRenderer.send('open-ai-debug-window'),
  getAiDebugWindowState: () => ipcRenderer.invoke('ai-debug:get-window-state'),
  publishAiDebugSnapshot: (snapshot: unknown) =>
    ipcRenderer.send('ai-debug:publish-snapshot', snapshot),
  getAiDebugSnapshot: () => ipcRenderer.invoke('ai-debug:get-snapshot'),
  onAiDebugSnapshot: (callback: (snapshot: unknown) => void) => {
    ipcRenderer.on('ai-debug:snapshot', (_event, snapshot) => callback(snapshot))
  },
  onAiDebugWindowState: (callback: (visible: boolean) => void) => {
    ipcRenderer.on('ai-debug-window-state', (_event, visible) => callback(Boolean(visible)))
  },
  requestAiDebugAction: (action: unknown) => ipcRenderer.send('ai-debug:request-action', action),
  onAiDebugAction: (callback: (action: unknown) => void) => {
    ipcRenderer.on('ai-debug:action', (_event, action) => callback(action))
  },
  removeAiDebugListeners: () => {
    ipcRenderer.removeAllListeners('ai-debug:snapshot')
    ipcRenderer.removeAllListeners('ai-debug-window-state')
    ipcRenderer.removeAllListeners('ai-debug:action')
  },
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
  agentProviderBalance: (apiKeyId?: string) =>
    ipcRenderer.invoke('agent:provider-balance', apiKeyId),
  agentConfigureProvider: (config: {
    profileId?: string
    name?: string
    apiKey?: string
    baseUrl?: string
    model?: string
    contextLength?: number
    reasoningContentMode?: string
  }) => ipcRenderer.invoke('agent:configure-provider', config),
  agentConfigureSavedProvider: (apiKeyId?: string, model?: string) =>
    ipcRenderer.invoke('agent:configure-saved-provider', apiKeyId, model),
  agentClearProviderConfig: () => ipcRenderer.invoke('agent:clear-provider-config'),
  agentTools: () => ipcRenderer.invoke('agent:tools'),
  agentCreateRun: (payload: unknown) => ipcRenderer.invoke('agent:create-run', payload),
  agentFetchRunEvents: (runId: string) => ipcRenderer.invoke('agent:fetch-run-events', runId),
  agentOpenRunEvents: (runId: string, streamId: string) =>
    ipcRenderer.invoke('agent:run-events-open', runId, streamId),
  agentCloseRunEvents: (streamId: string) =>
    ipcRenderer.invoke('agent:run-events-close', streamId),
  onAgentRunEventsChunk: (
    callback: (payload: { streamId: string; chunk: string }) => void
  ) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: { streamId: string; chunk: string }) =>
      callback(payload)
    ipcRenderer.on('agent:run-events-chunk', listener)
    return () => ipcRenderer.removeListener('agent:run-events-chunk', listener)
  },
  onAgentRunEventsDone: (callback: (payload: { streamId: string }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: { streamId: string }) =>
      callback(payload)
    ipcRenderer.on('agent:run-events-done', listener)
    return () => ipcRenderer.removeListener('agent:run-events-done', listener)
  },
  onAgentRunEventsError: (
    callback: (payload: { streamId: string; error: string; status?: number }) => void
  ) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: { streamId: string; error: string; status?: number }
    ) => callback(payload)
    ipcRenderer.on('agent:run-events-error', listener)
    return () => ipcRenderer.removeListener('agent:run-events-error', listener)
  },
  removeAgentRunEventsListeners: () => {
    ipcRenderer.removeAllListeners('agent:run-events-chunk')
    ipcRenderer.removeAllListeners('agent:run-events-done')
    ipcRenderer.removeAllListeners('agent:run-events-error')
  },
  agentResolveApproval: (approvalId: string, approved: boolean) =>
    ipcRenderer.invoke('agent:resolve-approval', approvalId, approved),
  agentResolveAsk: (askId: string, answers: unknown[]) =>
    ipcRenderer.invoke('agent:resolve-ask', askId, answers),
  agentCallTool: (name: string, args: unknown) => ipcRenderer.invoke('agent:call-tool', name, args),
  agentMcpStatus: () => ipcRenderer.invoke('agent:mcp-status'),
  agentCancelRun: (runId: string) => ipcRenderer.invoke('agent:cancel-run', runId),
  agentSkills: (workspace?: string) => ipcRenderer.invoke('agent:skills', workspace),
  agentSkill: (name: string, workspace?: string) =>
    ipcRenderer.invoke('agent:skill', name, workspace),
  agentAgents: (workspace?: string) => ipcRenderer.invoke('agent:agents', workspace),
  agentAgent: (name: string, workspace?: string) =>
    ipcRenderer.invoke('agent:agent', name, workspace),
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
  agentDeleteProvider: (providerId: string) =>
    ipcRenderer.invoke('agent:provider-delete', providerId),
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
  updateLocalAiConversationMeta: (userId: string, conversationId: string, payload: unknown) =>
    ipcRenderer.invoke('ai-local:update-conversation-meta', userId, conversationId, payload),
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
