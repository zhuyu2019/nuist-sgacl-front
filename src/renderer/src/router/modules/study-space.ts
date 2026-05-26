import { AppRouteRecord } from '@/types/router'

export const studySpaceRoutes: AppRouteRecord = {
  path: '/study-space',
  name: 'Studyspace',
  component: '/index/index',
  meta: {
    title: 'menus.studyspace.title',
    icon: 'ri:book-open-line',
    roles: ['R_SUPER', 'R_ADMIN', 'R_USER']
  },
  children: [
    {
      path: 'paper-manage',
      name: 'PaperLib',
      component: '/study-space/paper-manage',
      meta: {
        title: 'menus.studyspace.paperLib',
        icon: 'ri:article-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN', 'R_USER']
      }
    },
    {
      path: 'notebook',
      name: 'Notebook',
      component: '/study-space/notebook',
      meta: {
        title: 'menus.studyspace.notebook',
        icon: 'ri:booklet-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN', 'R_USER']
      }
    },
    {
      path: 'project-rep',
      name: 'ProjectRep',
      component: '/study-space/projectRep',
      meta: {
        title: 'menus.studyspace.projectRep',
        icon: 'ri:folder-3-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN', 'R_USER']
      }
    },
    {
      path: 'flashcard',
      name: 'FlashcardLib',
      component: '/study-space/flashcard',
      meta: {
        title: 'menus.studyspace.flashcardLib',
        icon: 'ri:stack-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN', 'R_USER']
      }
    },
    {
      path: 'latex-project',
      name: 'LatexProject',
      component: '/study-space/latex-editor',
      meta: {
        title: 'menus.studyspace.latexproject',
        icon: 'ri:file-edit-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN', 'R_USER']
      }
    }
  ]
}
