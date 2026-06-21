/**
 * LaTeX 编辑器类型定义模块
 *
 * 提供 Overleaf 风格 LaTeX 编辑器相关的类型定义
 *
 * ## 主要类型
 *
 * - 【项目】LatexProjectItem / LatexProjectCreate / LatexProjectUpdate
 * - 【文件】LatexFileItem
 * - 【快照】LatexSnapshotItem
 * - 【搜索】LatexSearchParams
 * - 【模板】LatexTemplateItem
 *
 * ## 使用场景
 *
 * - LaTeX 项目的增删改查
 * - 项目文件树管理
 * - 项目快照版本管理
 * - 模板选择与项目创建
 *
 * @module types/latex
 */

declare namespace Api {
  /** LaTeX 编辑器管理类型 */
  namespace LatexManage {
    /** LaTeX 项目列表项 */
    interface LatexProjectItem {
      /** 项目 ID（雪花算法） */
      id: string
      /** 项目名称 */
      name: string
      /** 项目描述 */
      description?: string
      /** 模板名称 */
      templateName?: string
      /** 主文件相对路径 */
      mainFile?: string
      /** 项目状态 */
      status: string
      /** 文件数量 */
      fileCount: number
      /** 快照数量 */
      snapshotCount: number
      /** 创建时间 */
      createdAt: string
      /** 更新时间 */
      updatedAt: string
    }

    /** LaTeX 项目创建参数 */
    interface LatexProjectCreate {
      /** 项目名称 */
      name: string
      /** 项目描述 */
      description?: string
      /** 模板项目 ID */
      templateId?: string
      /** 主文件相对路径 */
      mainFile?: string
    }

    /** LaTeX 项目更新参数 */
    interface LatexProjectUpdate {
      /** 项目名称 */
      name?: string
      /** 项目描述 */
      description?: string | null
      /** 主文件相对路径 */
      mainFile?: string | null
    }

    /** LaTeX 文件列表项 */
    interface LatexFileItem {
      /** 文件 ID（雪花算法） */
      id: string
      /** 所属项目 ID */
      projectId: string
      /** 父目录 ID（根目录为 null） */
      parentId?: string
      /** 文件/目录名称 */
      name: string
      /** 文件类型 */
      fileType: 'dir' | 'file' | 'latex' | 'bib' | 'cls' | 'sty' | 'figure'
      /** 文件路径（相对项目根） */
      filePath: string
      /** 静态文件访问 URL（图片等二进制文件使用） */
      fileUrl?: string
      /** 项目内相对路径，用于 LaTeX 引用 */
      projectPath?: string
      /** 文件大小（字节） */
      size: number
      /** 创建时间 */
      createdAt: string
      /** 更新时间 */
      updatedAt: string
    }

    /** LaTeX 文件树节点（后端构建，含 children 嵌套） */
    interface LatexFileTreeNode {
      /** 节点 ID */
      id: string
      /** 父节点 ID */
      parentId?: string
      /** 文件/目录名称 */
      name: string
      /** 文件类型 */
      fileType: 'dir' | 'file' | 'latex' | 'bib' | 'cls' | 'sty' | 'figure'
      /** 文件路径 */
      filePath: string
      /** 静态文件访问 URL（图片等二进制文件使用） */
      fileUrl?: string
      /** 项目内相对路径，用于 LaTeX 引用 */
      projectPath?: string
      /** 子节点 */
      children: LatexFileTreeNode[]
    }

    /** LaTeX 文件创建参数 */
    interface LatexFileCreate {
      /** 所属项目 ID */
      projectId: string
      /** 父目录 ID（根目录为 null） */
      parentId?: string
      /** 文件/目录名称 */
      name: string
      /** 文件类型 */
      fileType: 'dir' | 'file' | 'latex' | 'bib' | 'cls' | 'sty' | 'figure'
    }

    /** LaTeX 文件更新参数 */
    interface LatexFileUpdate {
      /** 文件/目录名称 */
      name?: string
      /** 父目录 ID */
      parentId?: string
    }

    /** LaTeX 快照创建参数 */
    interface LatexSnapshotCreate {
      /** 所属项目 ID */
      projectId: string
      /** 快照名称 */
      snapshotName: string
      /** 快照描述 */
      description?: string
    }

    /** LaTeX 快照列表项 */
    interface LatexSnapshotItem {
      /** 快照 ID（雪花算法） */
      id: string
      /** 所属项目 ID */
      projectId: string
      /** 快照名称 */
      snapshotName: string
      /** 快照描述 */
      description?: string
      /** 快照时的项目主文件 */
      mainFile?: string
      /** 快照包含文件数 */
      fileCount: number
      /** 创建时间 */
      createdAt: string
    }

    /** LaTeX 项目搜索参数 */
    interface LatexSearchParams {
      /** 项目名称（模糊搜索） */
      name?: string
      /** 当前页码 */
      page: number
      /** 每页条数 */
      pageSize: number
    }

    /** LaTeX 快照文件项（快照详情中的文件记录） */
    interface LatexSnapshotFileItem {
      /** 快照文件 ID */
      id: string
      /** 所属快照 ID */
      snapshotId: string
      /** 原始文件 ID */
      fileId: string
      /** 原始父文件 ID */
      parentFileId?: string
      /** 文件名 */
      fileName: string
      /** 文件类型 */
      fileType: string
      /** 项目内相对路径 */
      relativePath?: string
      /** 文本内容快照 */
      content?: string
      /** 图片文件路径 */
      filePath?: string
      /** 文件大小（字节） */
      size?: number
      /** 同级排序值 */
      sortOrder?: number
      /** 创建时间 */
      createdAt: string
    }

    /** LaTeX 快照详情（含快照文件列表） */
    interface LatexSnapshotDetailItem {
      /** 快照 ID */
      id: string
      /** 所属项目 ID */
      projectId: string
      /** 快照名称 */
      snapshotName: string
      /** 快照描述 */
      description?: string
      /** 快照时的项目主文件 */
      mainFile?: string
      /** 快照文件数 */
      fileCount: number
      /** 快照文件列表 */
      files: LatexSnapshotFileItem[]
      /** 创建时间 */
      createdAt: string
    }

    /** LaTeX 模板创建参数 */
    interface LatexTemplateCreate {
      /** 模板名称 */
      name: string
      /** 模板描述 */
      description?: string
    }

    /** LaTeX 模板更新参数 */
    interface LatexTemplateUpdate {
      /** 模板名称 */
      name?: string
      /** 模板描述 */
      description?: string
    }

    /** LaTeX 模板列表项 */
    interface LatexTemplateItem {
      /** 模板 ID（项目 ID） */
      id: string
      /** 模板名称 */
      name: string
      /** 模板描述 */
      description?: string
      /** 文件数量 */
      fileCount: number
      /** 创建时间 */
      createdAt?: string
    }

    /** LaTeX 编译请求参数 */
    interface LatexCompileRequest {
      /** 项目 ID */
      projectId: string
      /** 主文件名 */
      mainFile?: string
    }

    /** LaTeX 编译响应 */
    interface LatexCompileResponse {
      /** 是否编译成功 */
      success: boolean
      /** 编译日志 */
      log?: string
      /** PDF 文件 URL */
      pdfUrl?: string
    }

    /** LaTeX 编译缓存清理响应 */
    interface LatexCleanCompileCacheResponse {
      /** 删除的缓存文件数量 */
      deletedCount: number
    }
  }
}
