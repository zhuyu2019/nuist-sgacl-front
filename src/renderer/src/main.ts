import { createApp } from 'vue'
import App from './App.vue'
import { initStore } from './store'
import { initRouter } from './router'
import language from './locales'
import '@styles/core/tailwind.css'
import '@styles/index.scss'
import 'markstream-vue/index.css'
import 'katex/dist/katex.min.css'
import '@styles/core/markdown-overrides.scss'
import { enableKatex, enableMermaid } from 'markstream-vue'
enableMermaid()
enableKatex()
import '@utils/sys/console'
import { setupGlobDirectives } from './directives'
import { setupErrorHandle } from './utils/sys/error-handle'

const app = createApp(App)
initStore(app)
initRouter(app)
setupGlobDirectives(app)
setupErrorHandle(app)

app.use(language)
app.mount('#app')
