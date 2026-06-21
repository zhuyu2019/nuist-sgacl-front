import { AppRouteRecordRaw } from '@/utils/router'

/**
 * 静态路由配置（不需要登录就能访问的路由）。
 *
 * 属性说明：
 * isHideTab: true 表示不在标签页中显示
 *
 * 注意事项：
 * 1、path、name 不要和动态路由冲突，否则会导致路由冲突无法访问
 * 2、静态路由不管是否登录都可以访问
 */
export const staticRoutes: AppRouteRecordRaw[] = [
  {
    path: '/pdf-reader',
    name: 'PdfReader',
    component: () => import('@views/pdf-reader/index.vue'),
    meta: { title: 'PDF阅读器', isHideTab: true }
  },
  {
    path: '/note-editor',
    name: 'NoteEditor',
    component: () => import('@views/note-editor/index.vue'),
    meta: { title: '笔记编辑器', isHideTab: true }
  },
  {
    path: '/download',
    name: 'Download',
    component: () => import('@views/download/index.vue'),
    meta: { title: '下载管理', isHideTab: true }
  },
  {
    path: '/ai-assistant',
    name: 'AiAssistant',
    component: () => import('@views/ai-assistant/index.vue'),
    meta: { title: 'AI 助手', isHideTab: true }
  },
  {
    path: '/ai-debug',
    name: 'AiDebug',
    component: () => import('@views/ai-debug/index.vue'),
    meta: { title: 'AI 调试窗口', isHideTab: true }
  },
  {
    path: '/chat',
    name: 'Chat',
    component: () => import('@views/chat/index.vue'),
    meta: { title: '聊天', isHideTab: true }
  },
  {
    path: '/latex-editor',
    name: 'LatexEditor',
    component: () => import('@views/latex-editor/index.vue'),
    meta: { title: 'LaTeX编辑器', isHideTab: true }
  },
  {
    path: '/ssh-tool',
    name: 'SshTool',
    component: () => import('@views/ssh-tool/index.vue'),
    meta: { title: 'SSH 工具', isHideTab: true }
  },
  {
    path: '/tiptap-editor-test',
    name: 'TiptapEditorTest',
    component: () => import('@views/tiptap-editor-test/index.vue'),
    meta: { title: 'TipTap 编辑器测试', isHideTab: true }
  },
  {
    path: '/auth/login',
    name: 'Login',
    component: () => import('@views/auth/login/index.vue'),
    meta: { title: 'menus.login.title', isHideTab: true }
  },
  {
    path: '/auth/register',
    name: 'Register',
    component: () => import('@views/auth/register/index.vue'),
    meta: { title: 'menus.register.title', isHideTab: true }
  },
  {
    path: '/auth/forget-password',
    name: 'ForgetPassword',
    component: () => import('@views/auth/forget-password/index.vue'),
    meta: { title: 'menus.forgetPassword.title', isHideTab: true }
  },
  {
    path: '/403',
    name: 'Exception403',
    component: () => import('@views/exception/403/index.vue'),
    meta: { title: '403', isHideTab: true }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'Exception404',
    component: () => import('@views/exception/404/index.vue'),
    meta: { title: '404', isHideTab: true }
  },
  {
    path: '/500',
    name: 'Exception500',
    component: () => import('@views/exception/500/index.vue'),
    meta: { title: '500', isHideTab: true }
  },
  {
    path: '/outside',
    component: () => import('@views/index/index.vue'),
    name: 'Outside',
    meta: { title: 'menus.outside.title' },
    children: [
      // iframe 内嵌页面
      {
        path: '/outside/iframe/:path',
        name: 'Iframe',
        component: () => import('@/views/outside/Iframe.vue'),
        meta: { title: 'iframe' }
      }
    ]
  }
]
