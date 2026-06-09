/**
 * LaTeX 编译模块
 *
 * 通过后端 XeLaTeX 服务编译 LaTeX 项目，返回 PDF URL 或错误日志。
 *
 * ## 使用示例
 *
 * ```typescript
 * import { compileLatex, configureLatexCompiler } from '@/utils/latex-compiler'
 *
 * const result = await compileLatex({
 *   projectId: '1234567890',
 *   mainFile: 'main.tex'
 * }, (progress) => {
 *   console.log(`${progress.stage}: ${progress.percent}%`)
 * })
 *
 * if (result.success) {
 *   // result.pdfUrl 是 PDF 文件 URL
 *   window.open(result.pdfUrl)
 * } else {
 *   console.error(result.error, result.log)
 * }
 * ```
 *
 * @module utils/latex-compiler
 */

// ============================================================
// 公共类型定义
// ============================================================

/**
 * 编译输入：项目 ID + 主文件标识
 */
export interface CompileInput {
  /** 项目 ID */
  projectId?: string
  /** 主文件名（可选，不指定则自动检测 main.tex） */
  mainFile?: string
  /** 旧版浏览器端编译输入，保留给测试与兼容调用 */
  files?: Array<{ name: string; content: string | Blob | ArrayBuffer | Uint8Array }>
}

/**
 * 编译进度回调
 */
export interface CompileProgress {
  stage: string
  percent: number
}

/**
 * 编译结果
 */
export type CompileResult =
  | {
      success: true
      pdf: Blob
      pdfUrl?: string
      log?: string
    }
  | {
      success: false
      pdf?: undefined
      pdfUrl?: undefined
      log?: string
      error?: string
    }

// ============================================================
// 配置（保留接口兼容性，后端编译不再需要 baseUrl）
// ============================================================

export interface CompilerConfig {
  /** 不再使用，保留接口兼容 */
  baseUrl?: string
}

let _config: CompilerConfig = {}

/**
 * 配置编译器（后端编译模式下仅做存储，不再实际使用）
 */
export function configureLatexCompiler(config: CompilerConfig): void {
  _config = { ..._config, ...config }
}

// ============================================================
// 编译函数
// ============================================================

/**
 * 编译 LaTeX 项目
 *
 * 调用后端 XeLaTeX 编译 API，返回 PDF URL 或错误日志。
 *
 * @param input - 编译输入（projectId + 可选 mainFile）
 * @param onProgress - 进度回调（后端编译不支持实时进度，仅模拟）
 * @returns 编译结果
 */
export async function compileLatex(
  input: CompileInput,
  onProgress?: (progress: CompileProgress) => void
): Promise<CompileResult> {
  try {
    // 模拟进度：开始
    onProgress?.({ stage: '准备编译', percent: 10 })

    const { fetchCompileLatex } = await import('@/api/latex-manage')

    onProgress?.({ stage: '编译中', percent: 30 })

    const result = await fetchCompileLatex({
      projectId: input.projectId || '',
      mainFile: input.mainFile
    })

    onProgress?.({ stage: '完成', percent: 100 })

    if (result.success) {
      return {
        success: true,
        pdf: new Blob([], { type: 'application/pdf' }),
        pdfUrl: result.pdfUrl,
        log: result.log
      }
    } else {
      return {
        success: false,
        log: result.log,
        error: '编译失败'
      }
    }
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : String(e),
      log: String(e)
    }
  }
}
