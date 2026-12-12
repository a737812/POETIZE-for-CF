import Vue from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'
import ElementUI from 'element-ui'
import http from './utils/request'
import common from './utils/common'
import constant from './utils/constant'
import installSeo from './utils/seo'

/**
 * 站长 userId 兜底。
 *
 * constant.js 写死 userId: 1，本项目 admin 是 id=14。
 * home.vue 会从 sysConfig 拿到真实 id 并写 localStorage，
 * 但直接访问 /jotting 等页面时 home.vue 还没执行，
 * 这里在启动时先读一次缓存，避免「+」按钮不显示。
 */
const cachedBossUserId = localStorage.getItem('bossUserId')
if (cachedBossUserId) {
  constant.userId = Number(cachedBossUserId)
}
/**
 * 全局错误守卫 —— 隔离看板娘（Live2D）的崩溃。
 *
 * 实测：Live2D 在模型数据异常或没有 WebGL 的环境下会抛
 * "RangeError: Invalid array length"，且连续抛出多次，
 * 把主线程占满，导致整个页面白屏（连侧边栏、文章列表都渲染不出来）。
 *
 * 看板娘只是装饰，绝不能影响正文。这里在 window 层拦截这类异常，
 * 只打一条警告，不阻断后续脚本执行。
 */
const L2D_ERR = /live2d|loadMotion|Invalid array length|WebGL/i
window.addEventListener('error', (e) => {
  const msg = String((e && (e.message || (e.error && e.error.message))) || '')
  const src = String((e && e.filename) || '')
  if (L2D_ERR.test(msg) || /live2d/i.test(src)) {
    // 阻止错误继续冒泡打断 Vue 渲染
    e.preventDefault && e.preventDefault()
    console.warn('[live2d] 看板娘加载失败，已跳过：', msg.slice(0, 80))
  }
}, true)
window.addEventListener('unhandledrejection', (e) => {
  const msg = String((e && e.reason && (e.reason.message || e.reason)) || '')
  if (L2D_ERR.test(msg)) {
    e.preventDefault && e.preventDefault()
    console.warn('[live2d] 看板娘异步加载失败，已跳过：', msg.slice(0, 80))
  }
})

import mavonEditor from 'mavon-editor'
//引入js
import './utils/live2d'
import './utils/title'
//引入css
import './assets/css/animation.css'
import './assets/css/index.css'
import './assets/css/tocbot.css'
import './assets/css/color.css'
import './assets/css/markdown-highlight.css'
import './assets/css/font-awesome.min.css'
import 'mavon-editor/dist/css/index.css'

import {vueBaberrage} from 'vue-baberrage'

Vue.use(ElementUI)
Vue.use(vueBaberrage)
Vue.use(mavonEditor)

Vue.prototype.$http = http
Vue.prototype.$common = common
Vue.prototype.$constant = constant

Vue.config.productionTip = false

/**
 * 动态 SEO —— 每次路由切换更新 title / canonical / og / JSON-LD
 *
 * index.html 里的 canonical 是构建时写死的首页地址，
 * 不处理的话所有文章页的 canonical 都指向首页，
 * 会被搜索引擎判成重复内容。
 */
installSeo(router, store)


new Vue({
  router,
  store,
  render: h => h(App)
}).$mount('#app')
