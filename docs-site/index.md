---
layout: home

hero:
  name: POETIZE for CF
  text: Cloudflare 化的动态博客
  tagline: 官方 Vue 2 前端 + Workers 后端 + D1 数据库，零服务器成本
  image:
    src: /logo.svg
    alt: POETIZE for CF
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/quickstart
    - theme: alt
      text: 完整部署
      link: /guide/deploy
    - theme: alt
      text: 在线演示
      link: https://www.lwsnb.eu.cc

features:
  - icon: 🚀
    title: 零服务器成本
    details: 后端跑在 Cloudflare 边缘网络，Workers + D1 免费额度足够个人博客使用，不需要买 VPS 或数据库。
  - icon: 🎨
    title: 官方 UI 零改动
    details: 保留 POETIZE 官方 Vue 2.6 前端，通过接口适配层模拟原 Java 后端，一行代码都不用改。
  - icon: ⚡
    title: SSG 预渲染
    details: 构建时用 Puppeteer 把 16 个路由跑一遍，产出静态 HTML，爬虫无需执行 JS 即可读到正文。
  - icon: 🔍
    title: SEO 完整方案
    details: canonical、OG 卡片、六种 JSON-LD 结构化数据、面包屑、sitemap、RSS，一应俱全。
  - icon: 🗄️
    title: D1 即时生效
    details: 文章数据落 D1，发布后无需重新构建即可通过 API 访问，预渲染负责静态快照。
  - icon: 🔒
    title: 安全加固
    details: PBKDF2 密码、令牌哈希存储、CSRF 双提交、SQL 全参数化、CORS 白名单。
