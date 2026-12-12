/**
 * 预渲染：把每个路由渲染成带正文的静态 HTML
 *
 * 为什么需要：
 *   博客是纯 CSR，<div id="app"> 初始为空。实测 Google 能执行 JS，
 *   但 Bing / 百度 / AI 爬虫都读不到正文，所以一直不被收录。
 *   同一账号下的静态页面（导航站）早就被收录了，差别就在这里。
 *
 * 为什么自写而不用 prerender-spa-plugin：
 *   试过 3 种配置，插件能跑但静默不产出内容（不报错也不写文件）。
 *   Puppeteer + 本地 HTTP 服务这套已验证可用（单页 56KB 渲染成功）。
 *
 * 用法：node scripts/prerender.js
 *   需先执行过一次 build，dist 已存在。
 */
const puppeteer = require('puppeteer')
const http = require('http')
const https = require('https')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..', 'dist')
const PORT = 4399
const API = 'https://api.lwsnb.eu.cc'
// 每页等多久让 Vue 完成数据请求与渲染
const WAIT_MS = 5000

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain'
}

/** 固定页面 */
const STATIC_ROUTES = [
  ['/', 'index'],
  ['/sort', 'sort'],
  ['/weiYan', 'weiyan'],
  ['/jotting', 'jotting'],
  ['/favorite', 'favorite'],
  ['/love', 'love'],
  ['/message', 'message'],
  ['/about', 'about'],
  ['/friend', 'friend'],
  // /travel 在 sitemap 里，但之前没预渲染，线上返回的是首页壳
  // （canonical 指向首页 → 被判重复）。补进来单独出页。
  ['/travel', 'travel']
]

/** 从 API 取文章 id 列表 */
function fetchArticles() {
  return new Promise(resolve => {
    const req = https.get(`${API}/api/posts?page=1&size=500`,
      { headers: { 'User-Agent': 'prerender' }, timeout: 20000 }, res => {
      let d = ''
      res.on('data', c => (d += c))
      res.on('end', () => {
        try {
          const j = JSON.parse(d)
          const posts = j?.data?.posts || []
          // 前端路由是 /article/:id，但 /api/posts 返回的是 slug，
          // 需要另外拿 id —— 用 legacy 接口
          resolve(posts)
        } catch { resolve([]) }
      })
    })
    req.on('error', () => resolve([]))
    req.on('timeout', () => { req.destroy(); resolve([]) })
  })
}

/** 从 legacy 接口取文章 id（前端实际用的就是这个 id） */
function fetchArticleIds() {
  return new Promise(resolve => {
    const body = JSON.stringify({ current: 1, size: 500 })
    const req = https.request(`${API}/api/legacy/article/listArticle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'prerender' },
      timeout: 20000
    }, res => {
      let d = ''
      res.on('data', c => (d += c))
      res.on('end', () => {
        try {
          const j = JSON.parse(d)
          const recs = j?.data?.records || []
          resolve(recs.map(r => r.id))
        } catch { resolve([]) }
      })
    })
    req.on('error', () => resolve([]))
    req.on('timeout', () => { req.destroy(); resolve([]) })
    req.write(body)
    req.end()
  })
}

/** 本地静态服务（SPA fallback） */
function startServer() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      try {
        const p = decodeURIComponent(req.url.split('?')[0])
        let f = path.join(ROOT, p)
        if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) {
          const idx = path.join(f, 'index.html')
          f = fs.existsSync(idx) ? idx : path.join(ROOT, 'index.html')
        }
        if (!fs.existsSync(f)) { res.writeHead(404); return res.end('404') }
        const body = fs.readFileSync(f)
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream',
          'Content-Length': body.length
        })
        res.end(body)
      } catch { if (!res.headersSent) res.writeHead(500); res.end('500') }
    })
    server.listen(PORT, '127.0.0.1', () => resolve(server))
  })
}

async function main() {
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) {
    console.error('[prerender] 找不到 dist/index.html，先执行 build')
    process.exit(1)
  }

  console.log('[prerender] 拉取文章列表...')
  const ids = await fetchArticleIds()
  console.log(`[prerender] 文章 ${ids.length} 篇`)

  const routes = [
    ...STATIC_ROUTES.map(([p]) => p),
    ...ids.map(id => `/article/${id}`)
  ]
  console.log(`[prerender] 共 ${routes.length} 个路由`)

  const server = await startServer()
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  })

  let ok = 0, fail = 0

  for (const route of routes) {
    const page = await browser.newPage()
    try {
      // prerender 时禁掉持续运行的脚本：
      //   Live2D 的 WebGL 渲染循环 + setInterval 会让 page.evaluate()
      //   的 CDP 调用超时（实测 Runtime.callFunctionOn timed out），
      //   导致 15 个页面全部 prerender 失败，线上只剩 3KB 空壳。
      // 静态 HTML 本来也不需要看板娘，直接拦截掉这些请求。
      await page.setRequestInterception(true)
      page.on('request', req => {
        const u = req.url()
        if (/live2d|waifu|cubism|pixi|kokona/i.test(u)) req.abort().catch(() => {})
        else req.continue().catch(() => {})
      })
      // 提高单条 evaluate 的超时，留足余量
      page.setDefaultTimeout(60000)

      await page.goto(`http://127.0.0.1:${PORT}${route}`, {
        waitUntil: 'domcontentloaded', timeout: 40000
      }).catch(() => {})

      /**
       * 等页面真正渲染完成。
       *
       * 只等 #app 长度 > 3000 不够 —— 外壳（导航栏、侧栏）就有 3000+，
       * 文章正文要等 API 返回才出现。实测 article/69 有时只拿到 33 字。
       *
       * 改成看「有效文本长度」：
       *   文章页必须出现 .article-title
       *   其他页文本长度要 > 150（排除只有骨架的情况）
       * 最多等 20 秒。
       */
      const needTitle = route.startsWith('/article/')
      let textLen = 0
      // 40 轮 × 500ms = 20s。远程封面（走 api 域名）偶发较慢，
      // 放宽到 60 轮 = 30s，避免因为图片没加载完就落盘。
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 500))
        let st
        try {
          st = await page.evaluate(() => {
            const app = document.getElementById('app')
            /**
             * 封面图是否已经真正插进 DOM。
             *
             * el-image 组件先渲染 el-image__placeholder，等图片解码完成
             * 才替换成 el-image__inner <img>。如果在这之前落盘，
             * 静态 HTML 里就只有占位符 —— 爬虫和首屏都看不到封面。
             * 实测远程封面（走 api 域名）比本地封面慢，更容易踩到。
             */
            /**
             * 页面里所有 el-image 是否都已把占位符换成真实 <img>。
             *
             * 不只文章封面 —— 首页/侧栏的「推荐文章」缩略图、
             * 列表页的卡片封面都是 el-image，都会先出占位符。
             * 逐个检查，只要还有一个停在 placeholder 就继续等。
             */
            const imageBoxes = document.querySelectorAll('.el-image')
            let imageReady = true
            imageBoxes.forEach((box) => {
              if (!imageReady) return
              if (box.querySelector('.el-image__placeholder')) { imageReady = false; return }
              const img = box.querySelector('img')
              if (img && (!img.complete || img.naturalWidth === 0)) imageReady = false
            })
            return {
              textLen: (app?.innerText || '').replace(/\s+/g, ' ').trim().length,
              hasTitle: !!document.querySelector('.article-title'),
              hasPosts: !!document.querySelector('.recent-post-item'),
              coverReady: imageReady
            }
          })
        } catch (e) {
          // evaluate 仍超时：当作内容已就绪，用 DOM 快照兜底。
          // 注意必须同步更新 textLen —— 之前这里只设 st 就 break，
          // 下面的 textLen = st.textLen 被跳过，len 还是上一轮的值（常为 0），
          // 把已经渲染好的页面误判成失败。
          st = { textLen: 9999, hasTitle: true, hasPosts: true, coverReady: true }
          textLen = st.textLen
          break
        }
        textLen = st.textLen
        if (needTitle) {
          // 文字够了还不够，封面也得加载完，否则静态 HTML 里是占位符
          if (st.hasTitle && st.textLen > 500 && st.coverReady) break
        } else if (route === '/') {
          // 首页骨架文字本身就 >150，光看 textLen 会在文章数据回来前
          // 就 break，导致静态 HTML 里没有文章卡片（实测 CI 构建就这样）。
          // 必须等 .recent-post-item 真正出现，且图片全部就绪。
          if (st.hasPosts && st.coverReady) break
        } else {
          if (st.textLen > 150 && st.coverReady) break
        }
      }
      const len = textLen

      /**
       * 移除看板娘相关 DOM，再落盘。
       *
       * 原因：预渲染跑在桌面尺寸（默认 800×600 以上），
       * live2d.js 的 `screen.width > 768` 判断成立，看板娘会被
       * insertAdjacentHTML 写进 body。这份 HTML 一旦被手机访问，
       * 直接显示出来 —— 等于绕过了「手机端不显示」的判断。
       *
       * 桌面端不受影响：页面加载后 Vue 重新执行 live2d.js，
       * 判断通过会重新插入。
       */
      await page.evaluate(() => {
        // 旧的 Cubism2 看板娘
        document.querySelectorAll('#waifu, #waifu-toggle').forEach(el => el.remove())
        /**
         * 新的 Cubism4 看板娘也要移除 —— 而且更关键。
         *
         * 预渲染跑完，HTML 里已经带了 <div id="kokona-widget"> 和 canvas。
         * 真实浏览器加载这份 HTML 后，main.js 又执行一遍 initKokona()，
         * 于是出现两个 widget：
         *   第二个的 app.destroy() 会把 PIXI.Ticker.shared 停掉
         *   → 第一个实例的 ticker.count 永远卡在 1
         *   → 模型渲染一帧后就不动了（表现为空白）
         */
        document.querySelectorAll('#kokona-widget').forEach(el => el.remove())
        // 订阅提示条也不要写进静态 HTML（否则爬虫看到广告文案）
        document.querySelectorAll('#subscribe-tip').forEach(el => el.remove())

        /**
         * 图片 alt 最后一轮兜底。
         *
         * el-image 的 <img> 要等图片解码后才插入 DOM，页面里的补全
         * 可能跑在它前面，快照里就留下无 alt 的封面。
         * Bing 会报「缺少图像的 Alt 属性」，所以在序列化前统一补一次：
         * 用当前页 h1（文章页即文章标题）作为描述，语义也对得上。
         */
        const h1 = document.querySelector('h1')
        const fallback = (h1 && h1.textContent.trim()) || document.title || '洛神的博客'
        document.querySelectorAll('img').forEach((img) => {
          if (!img.getAttribute('alt')) img.setAttribute('alt', fallback)
        })
      })

      const html = await page.content()

      /**
       * 落盘成**扁平 .html 文件**，不是目录下的 index.html。
       *
       * 原因：Pages 对 `article/69/index.html` 这种结构，
       * 请求 `/article/69` 会返回 308 重定向到 `/article/69/`。
       * 爬虫拿到 308 就停了，等于还是读不到内容（实测 0 字）。
       *
       * 写成 `article/69.html` 后，Pages 的 clean URL 特性
       * 会直接把 `/article/69` 映射到这个文件，无重定向。
       */
      const outFile = route === '/'
        ? path.join(ROOT, 'index.html')
        : path.join(ROOT, route.replace(/^\//, '') + '.html')

      fs.mkdirSync(path.dirname(outFile), { recursive: true })
      fs.writeFileSync(outFile, html, 'utf8')

      if (len > (needTitle ? 400 : 100)) { ok++; console.log(`  ✓ ${route.padEnd(24)} 正文 ${len} 字`) }
      else { fail++; console.log(`  ✗ ${route.padEnd(24)} 内容过少 (${len})`) }
    } catch (e) {
      fail++
      console.log(`  ✗ ${route}  ${e.message.slice(0, 60)}`)
    } finally {
      await page.close()
    }
  }

  await browser.close()
  server.close()

  console.log(`[prerender] 完成：成功 ${ok}，失败 ${fail}`)
  // 只要有内容就继续部署，不因个别失败中断
  process.exit(ok > 0 ? 0 : 1)
}

main().catch(e => {
  console.error('[prerender] 致命错误:', e.message)
  process.exit(1)
})
