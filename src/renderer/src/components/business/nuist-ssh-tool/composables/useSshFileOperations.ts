interface SshFileRow {
  name: string
  path: string
  sizeText: string
  timeText: string
  mode: string
  icon: string
  isDirectory: boolean
  isSymbolicLink: boolean
}

interface UseSshFileOperationsOptions {
  sessionId: Ref<string>
  currentPath: Ref<string>
  reloadDirectory: (targetPath?: string) => Promise<void>
}

const normalizeRemotePath = (path: string) => {
  const trimmed = String(path || '').trim()
  if (!trimmed) return '/'
  const normalized = trimmed.replace(/\\/g, '/').replace(/\/+/g, '/')
  if (normalized === '/') return '/'
  return normalized.endsWith('/') ? normalized.slice(0, -1) : normalized
}

const joinRemotePath = (parentPath: string, name: string) => {
  const parent = normalizeRemotePath(parentPath)
  const normalizedName = String(name || '')
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
  return parent === '/' ? `/${normalizedName}` : `${parent}/${normalizedName}`
}

const getParentPath = (remotePath: string) => {
  const normalized = normalizeRemotePath(remotePath)
  if (normalized === '/') return '/'
  const parent = normalized.slice(0, normalized.lastIndexOf('/'))
  return parent || '/'
}

const readFileBase64 = async (file: File) => {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error || new Error('读取本地文件失败'))
    reader.readAsDataURL(file)
  })

  const commaIndex = dataUrl.indexOf(',')
  return commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl
}

const downloadBase64 = (fileName: string, dataBase64: string) => {
  const byteCharacters = atob(dataBase64)
  const buffer = new ArrayBuffer(byteCharacters.length)
  const bytes = new Uint8Array(buffer)

  for (let index = 0; index < byteCharacters.length; index += 1) {
    bytes[index] = byteCharacters.charCodeAt(index)
  }

  const url = URL.createObjectURL(new Blob([buffer]))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName || 'download'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function useSshFileOperations(options: UseSshFileOperationsOptions) {
  const fileOperating = ref(false)
  const fileOperationText = ref('')

  const runFileOperation = async (text: string, operation: () => Promise<void>) => {
    if (!options.sessionId.value) {
      ElMessage.warning('请先连接 SSH 会话')
      return
    }

    fileOperating.value = true
    fileOperationText.value = text
    try {
      await operation()
      await options.reloadDirectory(options.currentPath.value)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error || '文件操作失败')
      ElMessage.error(message)
    } finally {
      fileOperating.value = false
      fileOperationText.value = ''
    }
  }

  const createDirectory = async () => {
    if (!options.sessionId.value) {
      ElMessage.warning('请先连接 SSH 会话')
      return
    }

    try {
      const { value } = await ElMessageBox.prompt('请输入文件夹名称', '新建文件夹', {
        confirmButtonText: '创建',
        cancelButtonText: '取消',
        inputPlaceholder: '例如 logs',
        inputPattern: /^(?!\.{1,2}$)[^/\\:*?"<>|]+$/,
        inputErrorMessage: '名称不能为空，且不能包含 / \\ : * ? " < > |'
      })

      const name = String(value || '').trim()
      await runFileOperation('正在创建文件夹...', async () => {
        await window.api?.sshCreateDirectory(
          options.sessionId.value,
          joinRemotePath(options.currentPath.value, name)
        )
        ElMessage.success('文件夹已创建')
      })
    } catch (error) {
      if (error === 'cancel' || error === 'close') return
      const message = error instanceof Error ? error.message : String(error || '创建失败')
      ElMessage.error(message)
    }
  }

  const uploadFiles = async (files: File[]) => {
    const validFiles = files.filter((file) => file && file.size >= 0)
    if (validFiles.length === 0) return

    await runFileOperation(`正在上传 ${validFiles.length} 个文件...`, async () => {
      for (const file of validFiles) {
        fileOperationText.value = `正在上传 ${file.name}...`
        const dataBase64 = await readFileBase64(file)
        await window.api?.sshUploadFile({
          sessionId: options.sessionId.value,
          remotePath: joinRemotePath(options.currentPath.value, file.name),
          dataBase64
        })
      }
      ElMessage.success(validFiles.length === 1 ? '文件已上传' : '文件已全部上传')
    })
  }

  const downloadFile = async (row: SshFileRow) => {
    if (row.isDirectory) {
      ElMessage.info('当前暂不支持直接下载目录')
      return
    }

    await runFileOperation(`正在下载 ${row.name}...`, async () => {
      const result = await window.api?.sshDownloadFile(options.sessionId.value, row.path)
      if (!result?.dataBase64) throw new Error('下载内容为空')
      downloadBase64(result.name || row.name, result.dataBase64)
      ElMessage.success('文件已下载')
    })
  }

  const renameFile = async (row: SshFileRow) => {
    try {
      const { value } = await ElMessageBox.prompt('请输入新的名称', '重命名', {
        confirmButtonText: '保存',
        cancelButtonText: '取消',
        inputValue: row.name,
        inputPattern: /^(?!\.{1,2}$)[^/\\:*?"<>|]+$/,
        inputErrorMessage: '名称不能为空，且不能包含 / \\ : * ? " < > |'
      })

      const newName = String(value || '').trim()
      if (!newName || newName === row.name) return

      await runFileOperation(`正在重命名 ${row.name}...`, async () => {
        await window.api?.sshRenamePath(
          options.sessionId.value,
          row.path,
          joinRemotePath(getParentPath(row.path), newName)
        )
        ElMessage.success('重命名完成')
      })
    } catch (error) {
      if (error === 'cancel' || error === 'close') return
      const message = error instanceof Error ? error.message : String(error || '重命名失败')
      ElMessage.error(message)
    }
  }

  const deleteFile = async (row: SshFileRow) => {
    try {
      await ElMessageBox.confirm(
        `确定删除「${row.name}」吗？${row.isDirectory ? '目录会递归删除。' : ''}`,
        '删除文件',
        {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning'
        }
      )

      await runFileOperation(`正在删除 ${row.name}...`, async () => {
        await window.api?.sshDeletePath(options.sessionId.value, row.path)
        ElMessage.success('删除完成')
      })
    } catch (error) {
      if (error === 'cancel' || error === 'close') return
      const message = error instanceof Error ? error.message : String(error || '删除失败')
      ElMessage.error(message)
    }
  }

  return {
    fileOperating,
    fileOperationText,
    createDirectory,
    uploadFiles,
    downloadFile,
    renameFile,
    deleteFile
  }
}
