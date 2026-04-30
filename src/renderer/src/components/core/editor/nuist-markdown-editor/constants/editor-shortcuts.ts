export interface ShortcutGroup {
  title: string
  shortcuts: { keys: string; desc: string }[]
}

export const shortcutGroups: ShortcutGroup[] = [
  {
    title: '格式',
    shortcuts: [
      { keys: 'Ctrl+B', desc: '加粗' },
      { keys: 'Ctrl+I', desc: '斜体' },
      { keys: 'Ctrl+Shift+I', desc: '插入图片' },
      { keys: 'Ctrl+K', desc: '插入链接' },
      { keys: 'Ctrl+Shift+T', desc: '插入表格' },
      { keys: 'Ctrl+Shift+`', desc: '插入代码块' },
      { keys: 'Ctrl+Alt+U', desc: '任务列表' }
    ]
  },
  {
    title: '标题',
    shortcuts: [
      { keys: 'Ctrl+1', desc: '一级标题' },
      { keys: 'Ctrl+2', desc: '二级标题' },
      { keys: 'Ctrl+3', desc: '三级标题' }
    ]
  },
  {
    title: '列表',
    shortcuts: [
      { keys: 'Ctrl+U', desc: '无序列表' },
      { keys: 'Ctrl+Shift+U', desc: '有序列表' },
      { keys: 'Ctrl+Shift+-', desc: '分隔线' },
      { keys: 'Ctrl+Q', desc: '引用' }
    ]
  },
  {
    title: '其他',
    shortcuts: [
      { keys: 'Ctrl+Z', desc: '撤销' },
      { keys: 'Ctrl+Y', desc: '重做' },
      { keys: 'Ctrl+S', desc: '保存' },
      { keys: 'Ctrl+E', desc: '导出 Markdown' }
    ]
  }
]
