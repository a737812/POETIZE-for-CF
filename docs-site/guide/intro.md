---
title: 项目介绍
---

# 项目介绍

基于开源项目 [POETIZE](https://poetize.cn) 二次开发的**动态博客系统**。前端保留官方 Vue 2.6 原版，后端用 **Cloudflare Workers + D1** 完全重写，替换掉原本需要独立服务器的 Java SpringBoot + MySQL。

发布文章**无需重新构建**，数据落 D1 即时生效。同时用 **SSG 预渲染**输出静态 HTML，兼顾 SEO 与首屏速度。

## 为什么要重写后端

官方后端是 Java SpringBoot，部署需要一台服务器 + MySQL，维护成本高。

本项目的后端跑在 Cloudflare 边缘网络：

| 项目 | 官方方案 | 本项目 |
|---|---|---|
| 服务器 | 需要 VPS | 无，Serverless |
| 数据库 | MySQL | D1（SQLite） |
| 成本 | 服务器月租 | 免费额度内 0 成本 |
| 冷启动 | 无 | 边缘节点常驻，无冷启动 |
| 部署 | 手动传 jar | `wrangler deploy` 一条命令 |

关键设计是一层**接口适配器**：把 D1 数据映射成官方 Java 后端返回的格式（`{code, message, data}` 信封），让官方 Vue 前端无需任何改动即可运行，只需把 `baseURL` 指过来。

## 为什么要预渲染

纯 CSR 的 SPA 对搜索引擎不友好：

- 百度这类不执行 JS 的爬虫只能看到空壳
- 文章页的 canonical 容易全部指向首页，被判重复内容
- 首屏要等 JS 加载完才有内容

现在构建时用 Puppeteer 把每个路由跑一遍，产出静态 HTML，爬虫无需执行 JS 即可读到正文、标题、结构化数据。

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Vue 2.6 + Element UI + vue-cli 4 |
| 预渲染 | Puppeteer + 自研 prerender 脚本 |
| 后端 | Cloudflare Workers + Hono |
| 数据库 | Cloudflare D1（SQLite） |
| 存储 | Backblaze B2 |
| 邮件 | Brevo |
| 部署 | GitHub Actions → wrangler |

## 功能一览

| 模块 | 说明 |
|---|---|
| 文章管理 | 发布、编辑、删除、分类、标签、封面、置顶 |
| 访问控制 | 公开 / 登录可见 / 等级可见（LV1-LV6）/ 密码访问 |
| 用户系统 | 注册、登录、等级、用户类型（站长/管理员/普通） |
| 邮箱验证 | 注册验证码，Brevo 发信，15 分钟有效 |
| 评论系统 | 多级回复、点赞、表情、图片 |
| 内容模块 | 随笔、树洞、留言板、表白墙、收藏夹、友人帐 |
| 资源管理 | B2 直传、图库复用、缩略图预览 |
| 管理后台 | 13 个管理页 |
| SEO | sitemap、robots、RSS、OG 卡片、JSON-LD、面包屑 |

## 架构

```
┌─────────────┐
│   浏览器     │
└──────┬──────┘
       │
┌──────▼──────────────────────────────────┐
│  Cloudflare Workers · lwsnb-ssg          │
│  静态资源（assets 模式）                  │
│  ├─ dist/*.html      预渲染好的页面       │
│  ├─ dist/css|js      带 hash 的产物       │
│  └─ not_found_handling: SPA 兜底          │
└─────────────────────────────────────────┘
       │  fetch /api/*
┌──────▼──────────────────────────────────┐
│  Cloudflare Workers · blog-worker        │
│  （后端 API）                             │
└──────┬──────────────┬───────────────────┘
       │              │
  ┌────▼────┐   ┌─────▼──────┐   ┌─────────┐
  │   D1    │   │     B2     │   │  Brevo  │
  │ （数据） │   │  （存储）   │   │ （邮件） │
  └─────────┘   └────────────┘   └─────────┘
```

## 目录结构

```
POETIZE-for-CF/
├── fe/                     前端 + 预渲染
│   ├── src/
│   │   ├── components/     页面组件
│   │   ├── utils/          constant.js / request.js / seo.js
│   │   ├── store/          Vuex
│   │   └── assets/css/
│   ├── public/             静态资源、_headers
│   ├── scripts/
│   │   ├── gen-seo.js      构建前同步 sitemap / rss
│   │   └── prerender.js    Puppeteer 预渲染
│   └── wrangler.toml
├── backend/                后端 Worker
│   ├── src/
│   │   ├── index.ts        入口、CORS、安全头
│   │   ├── lib/            鉴权、加密、B2、邮件
│   │   ├── routes/         自有 API
│   │   └── legacy/         官方接口适配层
│   ├── schema.sql          17 张表
│   └── wrangler.toml
├── docs/                   本文档
└── .github/workflows/
    ├── deploy-backend.yml
    └── deploy-frontend.yml
```

## 许可证

遵循官方 POETIZE 的原始许可证 **GNU AGPL-3.0**。

这是强 copyleft 许可证：修改本项目并通过网络提供服务（包括部署成网站），必须以相同许可证公开修改后的完整源代码。
