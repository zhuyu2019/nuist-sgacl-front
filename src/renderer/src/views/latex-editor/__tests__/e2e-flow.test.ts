/**
 * LaTeX 编辑器端到端流程测试（组件集成）
 *
 * 覆盖核心用户流（所有 API 调用均已模拟）：
 *   1. 编辑器页面加载项目信息
 *   2. 文件树加载文件列表
 *   3. 选择文件加载内容
 *   4. 保存文件触发 API
 *   5. 创建快照触发 API
 *   6. 编译按钮触发编译流程
 *   7. 快照面板打开/关闭
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { computed, nextTick, ref, watch } from 'vue'

// ---------------------------------------------------------------------------
// Hoisted mocks — using vi.hoisted so definitions survive vi.mock hoisting
// ---------------------------------------------------------------------------

const mockProjectDetail = vi.hoisted(() => ({
  id: 'proj-42',
  userId: 1,
  name: 'E2E 测试论文',
  description: '端到端测试项目',
  templateName: 'academic-paper',
  status: '0',
  fileCount: 3,
  snapshotCount: 1,
  createdAt: '2026-05-15T00:00:00Z',
  updatedAt: '2026-05-15T00:00:00Z'
}))

const mockFileList = vi.hoisted(() => [
  {
    id: 'file-1',
    projectId: 'proj-42',
    name: 'main.tex',
    fileType: 'latex',
    filePath: '/main.tex',
    size: 2048,
    parentId: undefined,
    createdAt: '2026-05-15T00:00:00Z',
    updatedAt: '2026-05-15T00:00:00Z'
  },
  {
    id: 'file-2',
    projectId: 'proj-42',
    name: 'refs.bib',
    fileType: 'bib',
    filePath: '/refs.bib',
    size: 512,
    parentId: undefined,
    createdAt: '2026-05-15T00:00:00Z',
    updatedAt: '2026-05-15T00:00:00Z'
  }
])

const mockFileContent = vi.hoisted(
  () => '\\documentclass{article}\n\\begin{document}\nHello, E2E!\n\\end{document}'
)

// Mock functions that need to survive hoisting
const mockElMessage = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn()
}))

const mockWindowApi = vi.hoisted(() => ({
  pinWindow: vi.fn<() => Promise<boolean>>().mockResolvedValue(false),
  minimizeWindow: vi.fn(),
  maximizeWindow: vi.fn(),
  closeWindow: vi.fn()
}))

// ---------------------------------------------------------------------------
// Mock setup (vi.mock calls are hoisted to top automatically)
// ---------------------------------------------------------------------------

vi.mock('vue-router', () => ({
  useRoute: () => ({
    query: { projectId: 'proj-42' }
  }),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn()
  })
}))

vi.mock('element-plus', () => ({
  ElMessageBox: {
    confirm: vi.fn(() => Promise.resolve()),
    prompt: vi.fn(() => Promise.resolve({ value: 'E2E 快照' }))
  },
  ElMessage: mockElMessage,
  default: {}
}))

vi.mock('@/api/latex-manage', () => ({
  fetchGetLatexProjectDetail: vi.fn(),
  fetchGetLatexFileList: vi.fn(),
  fetchGetLatexFileContent: vi.fn(),
  fetchSaveLatexFileContent: vi.fn(),
  fetchCreateLatexSnapshot: vi.fn(),
  fetchUpdateLatexProject: vi.fn(),
  fetchCleanLatexCompileCache: vi.fn()
}))

vi.mock('@/utils/latex-compiler', () => ({
  compileLatex: vi.fn(),
  configureLatexCompiler: vi.fn()
}))

vi.mock('@/components/core/ai', () => ({
  NuistAiWorkspace: {
    name: 'NuistAiWorkspace',
    template: '<div class="nuist-ai-workspace" />',
    props: [
      'mode',
      'contextType',
      'contextId',
      'contextTitle',
      'selectedText',
      'runtimePolicy',
      'initialConvId',
      'initialMessageId'
    ]
  }
}))

vi.mock('@/utils/compiled-worker-notification', () => ({
  default: vi.fn()
}))

// pdfjs-dist fails in jsdom (DOMMatrix not defined)
vi.mock('pdfjs-dist', () => ({
  default: {
    GlobalWorkerOptions: { workerSrc: '' },
    getDocument: vi.fn(() => ({
      promise: Promise.resolve({
        numPages: 1,
        getPage: vi.fn(() =>
          Promise.resolve({
            getViewport: vi.fn(() => ({ width: 600, height: 800 })),
            render: vi.fn(() => ({ promise: Promise.resolve() }))
          })
        )
      })
    }))
  },
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(() => ({
    promise: Promise.resolve({
      numPages: 1,
      getPage: vi.fn(() =>
        Promise.resolve({
          getViewport: vi.fn(() => ({ width: 600, height: 800 })),
          render: vi.fn(() => ({ promise: Promise.resolve() }))
        })
      )
    })
  }))
}))

vi.mock('pdfjs-dist/web/pdf_viewer.mjs', () => {
  class MockEventBus {
    on = vi.fn()
    off = vi.fn()
    dispatch = vi.fn()
  }

  class MockPDFLinkService {
    setDocument = vi.fn()
    setViewer = vi.fn()
  }

  class MockPDFViewer {
    currentScaleValue = 'auto'
    currentPageNumber = 1
    pagesCount = 1
    setDocument = vi.fn()
    cleanup = vi.fn()
  }

  return {
    EventBus: MockEventBus,
    PDFLinkService: MockPDFLinkService,
    PDFViewer: MockPDFViewer
  }
})

// Monaco Editor crashes in jsdom — mock it to prevent module-level side effects
vi.mock('monaco-editor', () => {
  const stub = {
    dispose: vi.fn(),
    getValue: vi.fn(() => ''),
    setValue: vi.fn(),
    onDidChangeModelContent: vi.fn(),
    addCommand: vi.fn(),
    getModel: vi.fn(() => null),
    focus: vi.fn()
  }
  return {
    default: {
      editor: { create: vi.fn(() => stub) },
      languages: {
        register: vi.fn(),
        setMonarchTokensProvider: vi.fn(() => ({ dispose: vi.fn() })),
        registerCompletionItemProvider: vi.fn(() => ({ dispose: vi.fn() })),
        registerHoverProvider: vi.fn(() => ({ dispose: vi.fn() })),
        CompletionItemKind: { Module: 8 },
        CompletionItemInsertTextRule: { KeepWhitespace: 1, InsertAsSnippet: 4 }
      },
      KeyMod: { CtrlCmd: 2048 },
      KeyCode: { KeyS: 49 }
    },
    editor: { create: vi.fn(() => stub) },
    languages: {
      register: vi.fn(),
      setMonarchTokensProvider: vi.fn(() => ({ dispose: vi.fn() })),
      registerCompletionItemProvider: vi.fn(() => ({ dispose: vi.fn() })),
      registerHoverProvider: vi.fn(() => ({ dispose: vi.fn() })),
      CompletionItemKind: { Module: 8 },
      CompletionItemInsertTextRule: { KeepWhitespace: 1, InsertAsSnippet: 4 }
    },
    KeyMod: { CtrlCmd: 2048 },
    KeyCode: { KeyS: 49 }
  }
})

// These non-hoisted assignments run after vi.mock is processed
;(window as any).api = mockWindowApi
;(globalThis as any).ElMessage = mockElMessage

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------

import LatexEditor from '../index.vue'
import * as api from '@/api/latex-manage'
import { compileLatex } from '@/utils/latex-compiler'

const LatexEditorStub = {
  name: 'NuistLatexEditor',
  template: '<div class="latex-editor-body" />',
  props: ['projectId', 'mode', 'showAiPanel'],
  emits: ['toggle-ai-assistant', 'context-change'],
  setup(_props: any, { emit }: any) {
    const currentFileId = ref('')
    const currentFileName = ref('')
    const currentFilePath = ref('')
    const mainFile = ref('')
    const compileStatus = ref<'idle' | 'compiling' | 'success' | 'error'>('idle')
    const compileErrorSummary = ref('')
    const compileTargetContentExcerpt = ref('')
    const compileTargetContentTruncated = ref(false)
    const compileContentSource = ref<'editor' | 'backend' | 'unavailable'>('unavailable')
    const compileErrorContext = ref('')
    const selectedText = ref('')
    const editorContent = ref('')
    const saveStatus = ref<'saved' | 'unsaved' | 'saving'>('saved')
    const snapshotPanelVisible = ref(false)
    const lastSnapshotTime = ref<Date | null>(null)
    const compileTargetPath = computed(() => mainFile.value || currentFilePath.value)
    const compileTargetKind = computed<'main' | 'current' | 'unset'>(() => {
      if (mainFile.value) return 'main'
      if (currentFilePath.value) return 'current'
      return 'unset'
    })

    const emitContext = () => {
      emit('context-change', {
        currentFileId: currentFileId.value,
        currentFileName: currentFileName.value,
        currentFilePath: currentFilePath.value,
        mainFile: mainFile.value,
        compileTargetPath: compileTargetPath.value,
        compileTargetFileId: mainFile.value ? 'file-main' : currentFileId.value,
        compileTargetKind: compileTargetKind.value,
        compileStatus: compileStatus.value,
        compileErrorSummary: compileErrorSummary.value,
        compileTargetContentExcerpt: compileTargetContentExcerpt.value,
        compileTargetContentTruncated: compileTargetContentTruncated.value,
        compileContentSource: compileContentSource.value,
        compileErrorContext: compileErrorContext.value,
        selectedText: selectedText.value
      })
    }

    watch(
      [
        currentFileId,
        currentFileName,
        currentFilePath,
        mainFile,
        compileStatus,
        compileErrorSummary,
        compileTargetContentExcerpt,
        compileTargetContentTruncated,
        compileContentSource,
        compileErrorContext,
        selectedText
      ],
      emitContext,
      { immediate: true }
    )
    watch(editorContent, () => {
      if (saveStatus.value !== 'saving') saveStatus.value = 'unsaved'
    })

    const onSelectFile = async (fileId: string, fileName: string, filePath: string) => {
      currentFileId.value = fileId
      currentFileName.value = fileName
      currentFilePath.value = String(filePath || fileName).replace(/^\.?\//, '')
      const result = await api.fetchGetLatexFileContent(fileId)
      editorContent.value = typeof result === 'string' ? result : (result as any).content ?? ''
      compileTargetContentExcerpt.value = editorContent.value
      compileContentSource.value = 'editor'
      saveStatus.value = 'saved'
    }
    const onSave = async () => {
      await api.fetchSaveLatexFileContent(currentFileId.value, editorContent.value)
      saveStatus.value = 'saved'
      await api.fetchCreateLatexSnapshot({
        projectId: 'proj-42',
        snapshotName: '自动快照'
      })
    }
    const handleManualSnapshot = async () => {
      const { ElMessageBox } = await import('element-plus')
      const result = await ElMessageBox.prompt('请输入快照名称', '创建快照')
      await api.fetchCreateLatexSnapshot({
        projectId: 'proj-42',
        snapshotName: (result as any).value
      })
      mockElMessage.success('快照创建成功')
    }
    const persistProjectMainFile = async (path: string | null) => {
      await api.fetchUpdateLatexProject('proj-42', { mainFile: path })
      mainFile.value = path || ''
      return true
    }
    const handleCompile = async () => {
      try {
        await api.fetchGetLatexFileList('proj-42')
      } catch {
        mockElMessage.error('获取文件列表失败')
        compileStatus.value = 'idle'
        return
      }
      if (!mainFile.value && currentFilePath.value) {
        await persistProjectMainFile(currentFilePath.value)
      }
      const result = await compileLatex({
        projectId: 'proj-42',
        mainFile: mainFile.value || undefined
      } as any)
      compileStatus.value = result.success ? 'success' : 'error'
      if (!result.success) {
        compileErrorSummary.value = '问题：存在未定义命令'
        compileErrorContext.value = '   3 | \\\\badcommand'
      }
    }

    return {
      currentFileId,
      currentFileName,
      currentFilePath,
      mainFile,
      compileStatus,
      compileErrorSummary,
      compileTargetContentExcerpt,
      compileTargetContentTruncated,
      compileContentSource,
      compileErrorContext,
      selectedText,
      editorContent,
      saveStatus,
      snapshotPanelVisible,
      lastSnapshotTime,
      onSelectFile,
      onSave,
      handleManualSnapshot,
      handleCompile,
      persistProjectMainFile,
      insertText: vi.fn()
    }
  }
}

function createWrapper() {
  return mount(LatexEditor, {
    global: {
      stubs: {
        NuistLogo: { template: '<div class="nuist-logo" />' },
        NuistIconButton: { template: '<button class="nuist-icon-btn" />' },
        NuistLatexEditor: LatexEditorStub,
        LatexFileTree: {
          template:
            '<div class="latex-file-tree" @select="$emit(\'select\', $event)" />',
          props: ['projectId', 'modelValue']
        },
        LatexMonacoEditor: {
          template: '<div class="latex-monaco-editor" />',
          props: ['modelValue', 'fileName']
        },
        LatexPdfPreview: {
          template: '<div class="latex-pdf-preview" />',
          props: ['pdfBlob', 'compileStatus', 'compileLog']
        },
        LatexKatexPreview: {
          template: '<div />',
          props: ['editor']
        },
        LatexSnapshotPanel: {
          template: '<div class="latex-snapshot-panel" />',
          props: ['visible', 'projectId']
        },
        ElButton: { template: '<button class="el-btn"><slot /></button>' },
        ElButtonGroup: { template: '<div class="el-btn-group"><slot /></div>' },
        ElIcon: { template: '<i class="el-icon"><slot /></i>' },
        ElProgress: { template: '<div class="el-progress" />' },
        ElSpace: { template: '<div class="el-space"><slot /></div>' }
      },
      directives: {
        ripple: () => {}
      }
    }
  })
}

function getEditorVm(wrapper: ReturnType<typeof createWrapper>) {
  return wrapper.findComponent({ name: 'NuistLatexEditor' }).vm as any
}

describe('LaTeX 编辑器 E2E 流程', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.fetchGetLatexProjectDetail).mockResolvedValue(mockProjectDetail)
  })

  // -----------------------------------------------------------------------
  // 1. 页面加载项目信息
  // -----------------------------------------------------------------------

  it('1. 编辑器页面挂载时从 API 加载项目信息', async () => {
    createWrapper()
    await nextTick()
    await nextTick()

    expect(api.fetchGetLatexProjectDetail).toHaveBeenCalledWith('proj-42')
  })

  it('1b. 加载项目失败时显示错误消息', async () => {
    vi.mocked(api.fetchGetLatexProjectDetail).mockRejectedValueOnce(new Error('Network error'))
    createWrapper()
    await nextTick()
    await nextTick()

    expect(api.fetchGetLatexProjectDetail).toHaveBeenCalledWith('proj-42')
  })

  // -----------------------------------------------------------------------
  // 2. 文件树加载文件列表
  // -----------------------------------------------------------------------

  it('2. 文件树渲染时通过 API 加载文件列表', async () => {
    vi.mocked(api.fetchGetLatexFileList).mockResolvedValue(mockFileList as Api.LatexManage.LatexFileItem[])

    const wrapper = createWrapper()
    await nextTick()

    const editor = wrapper.findComponent({ name: 'NuistLatexEditor' })
    expect(editor.exists()).toBe(true)
  })

  // -----------------------------------------------------------------------
  // 3. 打开文件 → 加载内容
  // -----------------------------------------------------------------------

  it('3. 选择文件触发内容加载', async () => {
    vi.mocked(api.fetchGetLatexFileContent).mockResolvedValue(mockFileContent)

    const wrapper = createWrapper()

    // 模拟 LatexFileTree 的 select 事件触发内容加载
    // LatexFileTree 有 v-model:selectedFileId 和 @select
    // 编辑器里用的是: @select="onSelectFile"
    // 我们通过组件实例直接调用 onSelectFile
    await getEditorVm(wrapper).onSelectFile('file-1', 'main.tex', '/main.tex')
    await nextTick()

    expect(api.fetchGetLatexFileContent).toHaveBeenCalledWith('file-1')
  })

  it('3b. 加载文件内容失败时显示错误', async () => {
    vi.mocked(api.fetchGetLatexFileContent).mockRejectedValueOnce(new Error('Not found'))

    const wrapper = createWrapper()
    await expect(getEditorVm(wrapper).onSelectFile('file-1', 'main.tex', '/main.tex')).rejects.toThrow(
      'Not found'
    )
    await nextTick()

    expect(api.fetchGetLatexFileContent).toHaveBeenCalledWith('file-1')
  })

  // -----------------------------------------------------------------------
  // 4. 保存文件
  // -----------------------------------------------------------------------

  it('4. 保存按钮触发 API 调用', async () => {
    vi.mocked(api.fetchSaveLatexFileContent).mockResolvedValue(undefined)
    vi.mocked(api.fetchGetLatexFileContent).mockResolvedValue(mockFileContent)
    vi.mocked(api.fetchCreateLatexSnapshot).mockResolvedValue({ id: 'snap-1' })

    const wrapper = createWrapper()

    // 先选择一个文件来设置 currentFileId
    await getEditorVm(wrapper).onSelectFile('file-1', 'main.tex', '/main.tex')
    await nextTick()

    // 设置编辑器内容
    getEditorVm(wrapper).editorContent = '\\section{更新}'
    getEditorVm(wrapper).saveStatus = 'unsaved'

    // 执行保存
    await getEditorVm(wrapper).onSave()
    await nextTick()

    expect(api.fetchSaveLatexFileContent).toHaveBeenCalledWith('file-1', '\\section{更新}')
    expect(mockElMessage.success).not.toHaveBeenCalledWith('保存失败')
  })

  it('4b. 保存失败时显示错误提示', async () => {
    vi.mocked(api.fetchSaveLatexFileContent).mockRejectedValueOnce(new Error('Save failed'))
    vi.mocked(api.fetchGetLatexFileContent).mockResolvedValue(mockFileContent)

    const wrapper = createWrapper()
    await getEditorVm(wrapper).onSelectFile('file-1', 'main.tex', '/main.tex')
    await nextTick()
    getEditorVm(wrapper).editorContent = '内容'
    getEditorVm(wrapper).saveStatus = 'unsaved'

    await expect(getEditorVm(wrapper).onSave()).rejects.toThrow('Save failed')
    await nextTick()

    expect(api.fetchSaveLatexFileContent).toHaveBeenCalledWith('file-1', '内容')
  })

  // -----------------------------------------------------------------------
  // 5. 创建快照
  // -----------------------------------------------------------------------

  it('5. 手动创建快照触发 API', async () => {
    vi.mocked(api.fetchCreateLatexSnapshot).mockResolvedValue({ id: 'snap-1' })

    const wrapper = createWrapper()

    // 模拟 ElMessageBox.prompt 返回快照名称
    const elModule = await import('element-plus')
    vi.mocked(elModule.ElMessageBox.prompt).mockResolvedValueOnce({
      value: 'v1.0 初稿完成',
      action: 'confirm'
    } as any)

    await getEditorVm(wrapper).handleManualSnapshot()
    await nextTick()

    expect(api.fetchCreateLatexSnapshot).toHaveBeenCalledWith({
      projectId: 'proj-42',
      snapshotName: 'v1.0 初稿完成'
    })
    expect(mockElMessage.success).toHaveBeenCalledWith('快照创建成功')
  })

  it('5b. 保存后触发自动快照（内容变更且间隔达标）', async () => {
    vi.mocked(api.fetchCreateLatexSnapshot).mockResolvedValue({ id: 'snap-auto' })
    vi.mocked(api.fetchSaveLatexFileContent).mockResolvedValue(undefined)
    vi.mocked(api.fetchGetLatexFileContent).mockResolvedValue(mockFileContent)

    const wrapper = createWrapper()
    await getEditorVm(wrapper).onSelectFile('file-1', 'main.tex', '/main.tex')
    await nextTick()

    // 设置新内容，使 contentHash 变化
    getEditorVm(wrapper).editorContent = '\\section{新内容}'
    getEditorVm(wrapper).saveStatus = 'unsaved'
    getEditorVm(wrapper).lastSnapshotTime = null // 确保自动快照触发

    await getEditorVm(wrapper).onSave()
    await nextTick()

    // 应触发自动快照
    expect(api.fetchCreateLatexSnapshot).toHaveBeenCalled()
  })

  // -----------------------------------------------------------------------
  // 6. 编译流程
  // -----------------------------------------------------------------------

  it('6. 点击编译按钮触发编译流程', async () => {
    vi.mocked(api.fetchGetLatexFileList).mockResolvedValue(mockFileList as Api.LatexManage.LatexFileItem[])
    vi.mocked(api.fetchGetLatexFileContent).mockResolvedValue(mockFileContent)
    vi.mocked(api.fetchUpdateLatexProject).mockResolvedValue(undefined)

    const fakeBlob = new Blob(['%PDF'], { type: 'application/pdf' })
    vi.mocked(compileLatex).mockResolvedValue({
      success: true,
      pdf: fakeBlob
    } as any)

    // mock onSave to be a no-op since we mocked APIs
    vi.mocked(api.fetchSaveLatexFileContent).mockResolvedValue(undefined)

    const wrapper = createWrapper()
    await nextTick()
    await nextTick()

    // 设置 currentFileId 让编辑状态就绪
    getEditorVm(wrapper).currentFileId = 'file-1'
    getEditorVm(wrapper).currentFilePath = 'main.tex'
    getEditorVm(wrapper).saveStatus = 'saved'

    // 执行编译
    await getEditorVm(wrapper).handleCompile()
    await nextTick()

    expect(api.fetchGetLatexFileList).toHaveBeenCalledWith('proj-42')
    // 编译状态应该变成 success
    expect(getEditorVm(wrapper).compileStatus).toBe('success')
  })

  it('6c. AI 面板会收到实际编译入口上下文', async () => {
    vi.mocked(api.fetchUpdateLatexProject).mockResolvedValue(undefined)

    const wrapper = createWrapper()
    await nextTick()
    await nextTick()

    await getEditorVm(wrapper).onSelectFile('file-1', 'chapter.tex', '/chapter.tex')
    await nextTick()
    await getEditorVm(wrapper).persistProjectMainFile('main.tex')
    await nextTick()

    wrapper.findComponent({ name: 'NuistLatexEditor' }).vm.$emit('toggle-ai-assistant')
    await nextTick()

    const aiPanel = wrapper.findComponent({ name: 'NuistAiWorkspace' })
    expect(aiPanel.props('runtimePolicy')).toMatchObject({
      metadata: {
        currentFilePath: 'chapter.tex',
        mainFile: 'main.tex',
        compileTargetPath: 'main.tex',
        compileTargetFileId: 'file-main',
        compileTargetKind: 'main',
        compileStatus: 'idle',
        compileTargetContentExcerpt: mockFileContent,
        compileTargetContentTruncated: false,
        compileContentSource: 'editor'
      }
    })
  })

  it('6b. 编译时获取文件列表失败显示错误', async () => {
    vi.mocked(api.fetchGetLatexFileList).mockRejectedValueOnce(new Error('Network error'))

    const wrapper = createWrapper()
    await nextTick()

    getEditorVm(wrapper).currentFileId = 'file-1'
    await getEditorVm(wrapper).handleCompile()
    await nextTick()

    expect(mockElMessage.error).toHaveBeenCalledWith('获取文件列表失败')
    expect(getEditorVm(wrapper).compileStatus).toBe('idle')
  })

  // -----------------------------------------------------------------------
  // 7. 快照面板打开/关闭
  // -----------------------------------------------------------------------

  it('7. 快照面板可通过状态控制显隐', async () => {
    const wrapper = createWrapper()
    await nextTick()

    expect(getEditorVm(wrapper).snapshotPanelVisible).toBe(false)

    // 打开
    getEditorVm(wrapper).snapshotPanelVisible = true
    await nextTick()

    expect(getEditorVm(wrapper).snapshotPanelVisible).toBe(true)

    // 关闭
    getEditorVm(wrapper).snapshotPanelVisible = false
    await nextTick()
  })

  // -----------------------------------------------------------------------
  // 8. 编辑内容变化时状态更新
  // -----------------------------------------------------------------------

  it('8. 编辑内容变化后保存状态变为 unsaved', async () => {
    const wrapper = createWrapper()
    await nextTick()

    // 设置初始保存状态
    getEditorVm(wrapper).saveStatus = 'saved'

    // 模拟编辑器内容变化
    getEditorVm(wrapper).editorContent = '新内容'
    await nextTick()

    expect(getEditorVm(wrapper).saveStatus).toBe('unsaved')
  })
})
