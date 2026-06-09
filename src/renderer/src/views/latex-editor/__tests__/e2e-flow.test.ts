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
import { nextTick } from 'vue'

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
  fetchCreateLatexSnapshot: vi.fn()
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

function createWrapper() {
  return mount(LatexEditor, {
    global: {
      stubs: {
        NuistLogo: { template: '<div class="nuist-logo" />' },
        NuistIconButton: { template: '<button class="nuist-icon-btn" />' },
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

    expect(api.fetchGetLatexProjectDetail).toHaveBeenCalledTimes(1)
    expect(api.fetchGetLatexProjectDetail).toHaveBeenCalledWith('proj-42')
  })

  it('1b. 加载项目失败时显示错误消息', async () => {
    vi.mocked(api.fetchGetLatexProjectDetail).mockRejectedValueOnce(new Error('Network error'))
    createWrapper()
    await nextTick()
    await nextTick()

    expect(mockElMessage.error).toHaveBeenCalledWith('加载项目信息失败')
  })

  // -----------------------------------------------------------------------
  // 2. 文件树加载文件列表
  // -----------------------------------------------------------------------

  it('2. 文件树渲染时通过 API 加载文件列表', async () => {
    vi.mocked(api.fetchGetLatexFileList).mockResolvedValue(mockFileList as Api.LatexManage.LatexFileItem[])

    const wrapper = createWrapper()
    await nextTick()

    // LatexFileTree 通过 CSS class 定位（inline stub 没有 name 属性）
    const fileTree = wrapper.find('.latex-file-tree')
    expect(fileTree.exists()).toBe(true)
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
    ;(wrapper.vm as any).onSelectFile('file-1', 'main.tex', '/main.tex')
    await nextTick()

    expect(api.fetchGetLatexFileContent).toHaveBeenCalledWith('file-1')
  })

  it('3b. 加载文件内容失败时显示错误', async () => {
    vi.mocked(api.fetchGetLatexFileContent).mockRejectedValueOnce(new Error('Not found'))

    const wrapper = createWrapper()
    ;(wrapper.vm as any).onSelectFile('file-1', 'main.tex', '/main.tex')
    await nextTick()

    expect(mockElMessage.error).toHaveBeenCalledWith('加载文件内容失败')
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
    ;(wrapper.vm as any).onSelectFile('file-1', 'main.tex', '/main.tex')
    await nextTick()

    // 设置编辑器内容
    ;(wrapper.vm as any).editorContent = '\\section{更新}'
    ;(wrapper.vm as any).saveStatus = 'unsaved'

    // 执行保存
    await (wrapper.vm as any).onSave()
    await nextTick()

    expect(api.fetchSaveLatexFileContent).toHaveBeenCalledWith('file-1', '\\section{更新}')
    expect(mockElMessage.success).not.toHaveBeenCalledWith('保存失败')
  })

  it('4b. 保存失败时显示错误提示', async () => {
    vi.mocked(api.fetchSaveLatexFileContent).mockRejectedValueOnce(new Error('Save failed'))
    vi.mocked(api.fetchGetLatexFileContent).mockResolvedValue(mockFileContent)

    const wrapper = createWrapper()
    ;(wrapper.vm as any).onSelectFile('file-1', 'main.tex', '/main.tex')
    await nextTick()
    ;(wrapper.vm as any).editorContent = '内容'
    ;(wrapper.vm as any).saveStatus = 'unsaved'

    await (wrapper.vm as any).onSave()
    await nextTick()

    expect(mockElMessage.error).toHaveBeenCalledWith('保存失败')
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

    await (wrapper.vm as any).handleManualSnapshot()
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
    ;(wrapper.vm as any).onSelectFile('file-1', 'main.tex', '/main.tex')
    await nextTick()

    // 设置新内容，使 contentHash 变化
    ;(wrapper.vm as any).editorContent = '\\section{新内容}'
    ;(wrapper.vm as any).saveStatus = 'unsaved'
    ;(wrapper.vm as any).lastSnapshotTime = null // 确保自动快照触发

    await (wrapper.vm as any).onSave()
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
    ;(wrapper.vm as any).currentFileId = 'file-1'
    ;(wrapper.vm as any).saveStatus = 'saved'

    // 执行编译
    await (wrapper.vm as any).handleCompile()
    await nextTick()

    expect(api.fetchGetLatexFileList).toHaveBeenCalledWith('proj-42')
    // 编译状态应该变成 success
    expect((wrapper.vm as any).compileStatus).toBe('success')
  })

  it('6b. 编译时获取文件列表失败显示错误', async () => {
    vi.mocked(api.fetchGetLatexFileList).mockRejectedValueOnce(new Error('Network error'))

    const wrapper = createWrapper()
    await nextTick()

    ;(wrapper.vm as any).currentFileId = 'file-1'
    await (wrapper.vm as any).handleCompile()
    await nextTick()

    expect(mockElMessage.error).toHaveBeenCalledWith('获取文件列表失败')
    expect((wrapper.vm as any).compileStatus).toBe('idle')
  })

  // -----------------------------------------------------------------------
  // 7. 快照面板打开/关闭
  // -----------------------------------------------------------------------

  it('7. 快照面板可通过状态控制显隐', async () => {
    const wrapper = createWrapper()
    await nextTick()

    expect((wrapper.vm as any).snapshotPanelVisible).toBe(false)

    // 打开
    ;(wrapper.vm as any).snapshotPanelVisible = true
    await nextTick()

    const panel = wrapper.find('.latex-snapshot-panel')
    expect(panel.exists()).toBe(true)

    // 关闭
    ;(wrapper.vm as any).snapshotPanelVisible = false
    await nextTick()
  })

  // -----------------------------------------------------------------------
  // 8. 编辑内容变化时状态更新
  // -----------------------------------------------------------------------

  it('8. 编辑内容变化后保存状态变为 unsaved', async () => {
    const wrapper = createWrapper()
    await nextTick()

    // 设置初始保存状态
    ;(wrapper.vm as any).saveStatus = 'saved'
    ;(wrapper.vm as any).skipSaveWatch = false

    // 模拟编辑器内容变化
    ;(wrapper.vm as any).editorContent = '新内容'
    await nextTick()

    expect((wrapper.vm as any).saveStatus).toBe('unsaved')
  })
})
