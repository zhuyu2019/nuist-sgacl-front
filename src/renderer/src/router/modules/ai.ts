import { AppRouteRecord } from '@/types/router'

export const aiRoutes: AppRouteRecord = {
  path: '/ai',
  name: 'Ai',
  component: '/index/index',
  meta: {
    title: 'menus.ai.title',
    icon: 'ri:robot-line'
  },
  children: [
    {
      path: 'api-key',
      name: 'AiApiKey',
      component: '/ai/api-key',
      meta: {
        title: 'menus.ai.apiKey',
        icon: 'ri:key-2-line',
        keepAlive: true
      }
    },
    {
      path: 'knowledge',
      name: 'AiKnowledge',
      component: '/ai/knowledge',
      meta: {
        title: 'menus.ai.knowledge',
        icon: 'ri:database-2-line',
        keepAlive: true
      }
    },
    {
      path: 'agent-manager',
      name: 'AiAgentManager',
      component: '/ai/agent-manager',
      meta: {
        title: 'menus.ai.agentManager',
        icon: 'ri:node-tree',
        keepAlive: true
      }
    },
    {
      path: 'task-jobs',
      name: 'AiTaskJobs',
      component: '/ai/task-jobs',
      meta: {
        title: '后台任务',
        icon: 'ri:list-check-3',
        keepAlive: true
      }
    },
    {
      path: 'local-agent-test',
      name: 'AiLocalAgentTest',
      component: '/ai/local-agent-test',
      meta: {
        title: '本地 Agent',
        icon: 'ri:terminal-window-line',
        keepAlive: true
      }
    },
    {
      path: 'markstream-style-lab',
      name: 'AiMarkstreamStyleLab',
      component: '/ai/markstream-style-lab',
      meta: {
        title: 'Markdown 样式调试',
        icon: 'ri:markdown-line',
        keepAlive: true
      }
    }
  ]
}
