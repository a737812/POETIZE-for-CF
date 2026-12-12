/**
 * 动态 SEO —— 路由切换时更新 head 里的标签
 *
 * 背景：index.html 里的 canonical / title / og:* 是**构建时写死**的，
 * 所有页面共用同一套值。实测文章页的 canonical 指向首页，
 * 搜索引擎会把每篇文章当成首页的重复内容，等于自废武功。
 *
 * 这里在每次路由切换后按当前页面重算这几项：
 *   <title>           页面标题
 *   canonical         当前页规范化 URL
 *   og:title/desc/url 分享卡片
 *   og:image          文章封面（有的话）
 *   JSON-LD           站点 / 面包屑 / 文章 / 作者档案 结构化数据
 *
 * 为什么不在服务端做：前端是纯静态 CSR，Pages 没有 SSR 能力
 * （Functions 跑在 workerd，vue-server-renderer 依赖 Node API）。
 * 客户端改 head 对 Googlebot 有效（它会执行 JS 并读渲染后的 DOM），
 * 对百度这类不执行 JS 的引擎无效 —— 这点无法靠这里解决。
 *
 * 注：本站用 Puppeteer 预渲染（scripts/prerender.js），
 * 这些 JSON-LD 会被写进静态 HTML，所以对不执行 JS 的引擎也生效。
 *
 * 结构化数据类型参考 Google 搜索图库：
 *   https://developers.google.com/search/docs/appearance/structured-data/search-gallery
 * 与博客相关的只有下面几种，其余（Recipe / Product / Event / JobPosting 等）不适用：
 *   WebSite        站点身份、站名、语言
 *   Organization   发布方、logo
 *   BreadcrumbList 搜索结果里的路径层级
 *   BlogPosting    文章富媒体结果（标题、日期、作者、封面、分区、关键词）
 *   ProfilePage    作者档案页
 *   CollectionPage 列表页
 */

export const SITE = 'https://www.lwsnb.eu.cc'
const SITE_NAME = '洛神的博客'
const LOGO = SITE + '/poetize.jpg'
const AUTHOR = '洛神'

/** 各固定页面的标题后缀与描述 */
const STATIC_PAGES = {
  '/':            { name: '首页',   desc: '记录代码折腾与生活随笔' },
  '/sort':        { name: '文章',   desc: '按分类与标签浏览全部文章' },
  '/weiYan':      { name: '微言',   desc: '短句、想法与日常记录' },
  '/jotting':     { name: '随笔',   desc: '随手写下的片段' },
  '/love':        { name: '家',     desc: '生活的另一面' },
  '/favorite':    { name: '百宝箱', desc: '收藏的工具与资源' },
  '/travel':      { name: '旅拍',   desc: '路上的风景' },
  '/message':     { name: '留言',   desc: '留下点什么' },
  '/about':       { name: '关于',   desc: '关于本站与作者' },
  '/friend':      { name: '友链',   desc: '友情链接' },
  '/letter':      { name: '信件',   desc: '写给本站的信' },
  '/user':        { name: '个人中心', desc: '登录与账号设置' }
}

/** 设置或更新 <meta> */
function setMeta(attr, key, content) {
  if (!content) return
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/**
 * 更新页面唯一的 <h1>。
 *
 * index.html 里那个 h1 是视觉隐藏的站点名，所有页面共用。
 * 但 h1 应该反映「这一页讲什么」：文章页必须是文章标题，
 * 否则搜索引擎认为标题与正文不对应（Bing 会报 h1 与标题不匹配）。
 * 这里只改文字，样式完全沿用原来那套 sr-only，不影响视觉。
 */
function setH1(text) {
  if (!text) return
  let el = document.querySelector('h1')
  if (!el) {
    el = document.createElement('h1')
    el.setAttribute('style', 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;margin:-1px;padding:0;border:0;')
    document.body.insertBefore(el, document.body.firstChild)
  }
  if (el.textContent.trim() !== text) el.textContent = text
}

/**
 * 给缺 alt 的图片补描述。
 *
 * Element 的 el-image 渲染出的 <img> 不带 alt（首页背景、头像、
 * 文章封面、卡片缩略图都是它渲染的），markdown 里没写 alt 的图片同样为空。
 * Bing 会报「缺少图像的 Alt 属性」，这里统一兜底：
 *   - 已有有意义 alt 的不动
 *   - 空的、或只是站点名的占位值 → 换成当前页主题（文章页即文章标题）
 */
let altFallback = SITE_NAME

function fillImageAlt(fallback) {
  const txt = fallback || altFallback || SITE_NAME
  altFallback = txt
  document.querySelectorAll('img').forEach((img) => {
    const cur = img.getAttribute('alt')
    if (!cur || cur === SITE_NAME) img.setAttribute('alt', txt)
  })
}

/** 设置 canonical */
function setCanonical(url) {
  let el = document.head.querySelector('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', url)
}

/**
 * 替换 JSON-LD（同一时刻只保留一份，避免累积）
 * data 可以是对象，也可以是数组 —— 数组会被包进 @graph，
 * 这样一页里多个实体共用一个 @context，是 Google 推荐写法。
 */
function setJsonLd(id, data) {
  let el = document.getElementById(id)
  if (!data) { if (el) el.remove(); return }
  if (!el) {
    el = document.createElement('script')
    el.type = 'application/ld+json'
    el.id = id
    document.head.appendChild(el)
  }
  /**
   * 每个独立实体都补 @context。
   *
   * 之前只在数组分支的 @graph 外层加了 @context，单对象（面包屑、
   * CollectionPage、ProfilePage、BlogPosting、ld-blog）序列化后是裸对象，
   * 客户端路由切换时会写出缺 @context 的 JSON-LD，
   * Google 富媒体测试会报 Missing @context。
   */
  const CTX = 'https://schema.org'
  const withCtx = (obj) => (obj && !obj['@context'] ? { '@context': CTX, ...obj } : obj)
  const payload = Array.isArray(data)
    ? { '@context': CTX, '@graph': data.map(withCtx) }
    : withCtx(data)
  el.textContent = JSON.stringify(payload)
}

/** 去掉 URL 里的 query 和 hash，得到规范化地址 */
function canonicalOf(path) {
  const clean = path.split('?')[0].split('#')[0]
  return SITE + (clean === '/' ? '/' : clean.replace(/\/$/, ''))
}

/**
 * 当前页的**正式**地址。
 *
 * 不要用 location.origin：预渲染跑在 http://127.0.0.1:4399，
 * 直接拼 origin 会把 localhost 写进静态 HTML 的 canonical 和 og:url，
 * Google 读到后会认为规范网址是 127.0.0.1，从而把文章判成重复网页。
 * 这里只取 pathname，主机名固定用 SITE。
 */
function currentUrl() {
  if (typeof location === 'undefined') return SITE + '/'
  const p = location.pathname.replace(/\/$/, '')
  return SITE + (p === '' ? '/' : p)
}

/* ───────────────────────── 各类 schema 构造器 ───────────────────────── */

/** 站点身份：站名、语言、发布方。每页都带，帮助搜索引擎确认站点归属 */
function websiteSchema() {
  return [
    {
      '@type': 'WebSite',
      '@id': SITE + '/#website',
      name: SITE_NAME,
      alternateName: ['lwsnb', 'LWSNB', '洛神'],
      url: SITE + '/',
      inLanguage: 'zh-CN',
      publisher: { '@id': SITE + '/#organization' }
    },
    {
      '@type': 'Organization',
      '@id': SITE + '/#organization',
      name: SITE_NAME,
      url: SITE + '/',
      logo: {
        '@type': 'ImageObject',
        '@id': SITE + '/#logo',
        url: LOGO,
        contentUrl: LOGO,
        caption: SITE_NAME
      }
    }
  ]
}

/**
 * 面包屑：反映页面在站点中的真实层级。
 * item 必须是可访问的真实 URL，Google 会校验。
 */
function breadcrumbSchema(crumbs) {
  return {
    '@type': 'BreadcrumbList',
    '@id': (crumbs[crumbs.length - 1].url || SITE + '/') + '#breadcrumb',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.url
    }))
  }
}

/** 非文章页的通用面包屑：首页 > 当前页 */
function genericCrumbs(path, pageName) {
  const crumbs = [{ name: '首页', url: SITE + '/' }]
  if (path !== '/' && pageName) {
    crumbs.push({ name: pageName, url: canonicalOf(path) })
  }
  return crumbs
}

/* ───────────────────────── 安装到路由 ───────────────────────── */

export default function installSeo(router, store) {
  router.afterEach((to) => {
    const webInfo = (store && store.state && store.state.webInfo) || {}
    const siteName = webInfo.webName || SITE_NAME
    const author = webInfo.author || AUTHOR

    const meta = to.meta || {}
    const base = STATIC_PAGES[to.path] || {}
    const pageName = meta.seoName || base.name || ''
    const desc = meta.seoDesc || base.desc || ''
    const url = canonicalOf(to.path)

    // ── 标题 ──
    // 首页用站点名 + 副标题；其余页面「页面名 · 站点名」
    /**
     * 列表页/固定页原来的标题只有「页面名 · 站点名」，中文十来个字，
     * Bing 会判「标题太短」，搜索结果里也看不出这页有什么内容。
     * 这里把页面的描述一起拼进去，既有信息量又控制在 30 字上下。
     */
    const title = to.path === '/'
      ? `${siteName} · 记录折腾与生活｜前端、后端与 Cloudflare 踩坑笔记`
      : (pageName
          ? `${pageName} · ${siteName}${desc ? '｜' + desc : ''}`
          : siteName)
    /**
     * 文章页不要在这里改标题和 h1。
     *
     * 路由守卫只知道「这是文章页」，拿不到文章标题和摘要，
     * 如果照常执行，标题会先被改写成站点名（「洛神的博客」5 个字），
     * 等接口回来才由 setArticleMeta 换成完整标题。
     * Bing 的渲染爬虫会在中间态取快照，于是判「标题过短」——
     * 这也是为什么首页正常、文章页全被判短。
     *
     * 静态 HTML 里已经是预渲染好的正确标题，直接保留即可；
     * 客户端跳转过来时，等文章组件拿到数据再设。
     */
    if (to.name !== 'article') {
      document.title = title
      setH1(pageName ? `${pageName} · ${siteName}` : siteName)
    }

    // 描述也按页面区分，避免所有页面共用首页那段
    // 首页保留 index.html 里那段更完整的站点描述，其余页用各自的描述
    if (desc && to.name !== 'article' && to.path !== '/') {
      setMeta('name', 'description', desc)
    }

    // ── canonical：指向当前页，不是首页 ──
    setCanonical(url)

    // ── Open Graph / Twitter ──
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:url', url)
    setMeta('property', 'og:site_name', siteName)
    setMeta('property', 'og:type', to.name === 'article' ? 'article' : 'website')
    setMeta('property', 'og:locale', 'zh_CN')
    if (desc) setMeta('property', 'og:description', desc)
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:card', 'summary_large_image')
    if (desc) setMeta('name', 'twitter:description', desc)

    // 非文章页用默认封面，文章页由组件自己覆盖
    if (to.name !== 'article' && webInfo.backgroundImage) {
      setMeta('property', 'og:image', webInfo.backgroundImage)
      setMeta('name', 'twitter:image', webInfo.backgroundImage)
    }

    // ── 图片 alt 兜底：立即补一次，异步渲染的内容再补两次 ──
    const altText = pageName ? `${pageName} · ${siteName}` : siteName
    fillImageAlt(altText)
    setTimeout(() => fillImageAlt(altText), 600)
    setTimeout(() => fillImageAlt(altText), 1800)
    if (!window.__imgAltMO && typeof MutationObserver !== 'undefined') {
      let t = null
      window.__imgAltMO = new MutationObserver(() => {
        clearTimeout(t)
        t = setTimeout(() => fillImageAlt(), 150)
      })
      window.__imgAltMO.observe(document.body, { childList: true, subtree: true })
    }

    // ── 站点级 JSON-LD：每页都放 ──
    setJsonLd('ld-site', websiteSchema())

    // ── 面包屑与页面类型 ──
    if (to.name === 'article') {
      /**
       * 文章页的 Article schema 与面包屑由 article.vue 拿到数据后写入
       * （路由守卫只知道「这是文章页」，不知道文章属于哪个分类）。
       * 这里先清掉上一页残留，避免首页 Blog 与文章正文混在一起。
       */
      setJsonLd('ld-article', null)
      setJsonLd('ld-breadcrumb', null)
      setJsonLd('ld-collection', null)
    } else {
      setJsonLd('ld-article', null)
      setJsonLd('ld-blog', {
        '@type': 'Blog',
        '@id': SITE + '/#blog',
        name: siteName,
        url: SITE + '/',
        author: { '@type': 'Person', name: author, url: SITE + '/about' },
        description: `${siteName}，${STATIC_PAGES['/'].desc}`,
        inLanguage: 'zh-CN',
        publisher: { '@id': SITE + '/#organization' }
      })

      // 面包屑：首页 > 当前页
      const crumbs = genericCrumbs(to.path, pageName)
      setJsonLd('ld-breadcrumb', crumbs.length > 1 ? breadcrumbSchema(crumbs) : null)

      // 列表页额外标注 CollectionPage，让引擎知道这是索引页而非文章
      if (to.path === '/sort') {
        setJsonLd('ld-collection', {
          '@type': 'CollectionPage',
          name: pageName || '文章',
          url: url,
          isPartOf: { '@id': SITE + '/#website' },
          inLanguage: 'zh-CN'
        })
      } else {
        setJsonLd('ld-collection', null)
      }

      // 关于页同时是作者档案页
      if (to.path === '/about') {
        setJsonLd('ld-profile', {
          '@type': 'ProfilePage',
          mainEntity: {
            '@type': 'Person',
            '@id': SITE + '/#person',
            name: author,
            url: SITE + '/about',
            description: '本站作者，折腾前端、后端与 Cloudflare。',
            image: LOGO,
            worksFor: { '@id': SITE + '/#organization' }
          }
        })
      } else {
        setJsonLd('ld-profile', null)
      }
    }
  })
}

/* ───────────────────────── 供文章页调用 ───────────────────────── */

/**
 * 写入单篇文章的结构化数据。
 *
 * 字段对应 Google 文章富媒体结果的必需/推荐项：
 *   headline / image / datePublished / author  必需
 *   dateModified / publisher.logo              推荐
 *   articleSection / keywords                  帮助归类（对应分类与标签）
 *   commentCount / wordCount                   内容深度信号
 */
export function setArticleSchema(opts) {
  const {
    title, desc, cover, date, updated, author,
    section, keywords, commentCount, wordCount, url
  } = opts || {}

  const pageUrl = url || currentUrl()

  setJsonLd('ld-article', {
    '@type': 'BlogPosting',
    '@id': pageUrl + '#article',
    headline: title,
    description: desc || '',
    image: cover ? [cover] : undefined,
    datePublished: date || undefined,
    dateModified: updated || date || undefined,
    author: {
      '@type': 'Person',
      name: author || AUTHOR,
      url: SITE + '/about'
    },
    publisher: {
      '@type': 'Organization',
      '@id': SITE + '/#organization',
      name: SITE_NAME,
      logo: { '@type': 'ImageObject', url: LOGO }
    },
    articleSection: section || undefined,
    keywords: (keywords && keywords.length) ? keywords.join(',') : undefined,
    commentCount: typeof commentCount === 'number' ? commentCount : undefined,
    wordCount: typeof wordCount === 'number' ? wordCount : undefined,
    inLanguage: 'zh-CN',
    isPartOf: { '@type': 'Blog', '@id': SITE + '/#blog', name: SITE_NAME, url: SITE + '/' },
    mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
    url: pageUrl
  })
}

/**
 * 文章页面包屑：首页 > 文章 > 分类 >（标签）> 文章标题
 *
 * 每一级都对应站点里真实存在的可访问地址：
 *   首页   /
 *   文章   /sort
 *   分类   /sort?sortId=x        —— 页面上「技术 ▶ 标签」那一行就是这个入口
 *   标签   /sort?labelId=y
 */
export function setArticleBreadcrumb({ title, sortId, sortName, labelId, labelName, url }) {
  const pageUrl = url || currentUrl()
  const crumbs = [
    { name: '首页', url: SITE + '/' },
    { name: '文章', url: SITE + '/sort' }
  ]
  if (sortName && sortId) {
    crumbs.push({ name: sortName, url: SITE + '/sort?sortId=' + sortId })
  }
  if (labelName && labelId) {
    crumbs.push({ name: labelName, url: SITE + '/sort?labelId=' + labelId })
  }
  crumbs.push({ name: title, url: pageUrl })
  setJsonLd('ld-breadcrumb', breadcrumbSchema(crumbs))
}

/** 供 article.vue 调用：覆盖 title / og，文章页需要真实标题 */
export function setArticleMeta({ title, desc, cover }) {
  const siteName = SITE_NAME
  const full = title ? `${title} · ${siteName}` : siteName
  document.title = full
  setH1(title || siteName)
  fillImageAlt(title || siteName)
  setMeta('property', 'og:title', full)
  setMeta('name', 'twitter:title', full)
  if (desc) {
    setMeta('property', 'og:description', desc)
    setMeta('name', 'twitter:description', desc)
    setMeta('name', 'description', desc)
  }
  if (cover) {
    setMeta('property', 'og:image', cover)
    setMeta('name', 'twitter:image', cover)
  }
  setCanonical(currentUrl())
}
