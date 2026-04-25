import { AppRouteRecord } from '@/types/router'
import { WEB_LINKS } from '@/utils/constants'

export const helpRoutes: AppRouteRecord[] = [
  {
    name: 'OldVersion',
    path: '',
    component: '',
    meta: {
      title: 'menus.help.oldVersion',
      icon: 'ri:subway-line',
      link: WEB_LINKS.OldVersion,
      isIframe: false,
      keepAlive: false
    }
  }
]
