---
title: 快速开始
---

# 快速开始

10 分钟把博客跑起来。需要先准备 Cloudflare 账号和一个域名。

## 前置要求

| 工具 | 版本 |
|---|---|
| Node.js | ≥ 20 |
| npm | ≥ 10 |
| Cloudflare 账号 | 免费版即可 |
| Git | ≥ 2.30 |

## 第一步：克隆仓库

```bash
git clone https://github.com/lws666/POETIZE-for-CF.git
cd POETIZE-for-CF
```

## 第二步：建数据库

```bash
cd backend

# 创建 D1 数据库
npx wrangler d1 create blog-db
```

输出里会有一行 `database_id = "xxxxx"`，复制它填进 `backend/wrangler.toml`：

```toml
[[d1_databases]]
binding = "DB"
database_name = "blog"
database_id = "这里填你的 ID"
```

建表（**必须带 `--remote`**，否则只写本地模拟库）：

```bash
npx wrangler d1 execute blog-db --file=./schema.sql --remote
```

## 第三步：配密钥

```bash
npx wrangler secret put B2_ACCESS_KEY_ID
npx wrangler secret put B2_SECRET_ACCESS_KEY
npx wrangler secret put UPLOAD_TOKEN
```

B2 用于图片存储。暂时不传图片的话可以先跳过，但后台的图片上传功能会不可用。

## 第四步：部署后端

```bash
npx wrangler deploy
```

成功后控制台会输出 Worker 地址，形如 `https://blog-worker.<你的子域>.workers.dev`。

验证一下：

```bash
curl https://blog-worker.<你的子域>.workers.dev/api/legacy/webInfo/getWebInfo
```

返回 `{"code":200,...}` 就说明后端通了。

## 第五步：改前端配置

前端要知道 API 在哪。改 `fe/src/utils/constant.js`：

```js
baseURL: 'https://你的-worker-地址'
```

同时改 `fe/src/utils/seo.js` 第 34 行的站点域名：

```js
export const SITE = 'https://你的域名'
```

::: warning 这一步不能忘
`SITE` 常量是 canonical、OG、JSON-LD 里所有绝对地址的来源。
改错了会导致搜索引擎读到错误的规范网址，文章被判重复内容。
:::

## 第六步：构建并部署

```bash
cd ../fe
npm install

# 构建（含 sitemap 同步 + 预渲染，约 3 分钟）
NODE_OPTIONS=--openssl-legacy-provider npm run build

npx wrangler deploy --config wrangler.toml
```

::: tip 为什么要带 NODE_OPTIONS
vue-cli 用的是 webpack 4，在 Node 17+ 上会因 OpenSSL 3 报 `ERR_OSSL_EVP_UNSUPPORTED`。
这个变量没有写死在 `package.json` 里，每次构建都要手动带。
:::

## 第七步：绑定域名

到 Cloudflare Dashboard → Workers & Pages → 你的 Worker → Settings → Domains & Routes，
添加自定义域名。

::: warning 不要写回 wrangler.toml
如果域名走的是 CDN 中转链路（比如手工 CNAME 到第三方），
在 `wrangler.toml` 里写 `custom_domain` 会让每次部署都报
`code 100117`。绑定在面板操作一次即可，配置里留空。
:::

## 完成

访问你的域名，应该能看到博客首页。

默认没有管理员账号，需要直接往 D1 里插一条：

```bash
npx wrangler d1 execute blog-db --remote --command \
  "INSERT INTO users (username, password_hash, salt, role, user_type, user_lv, created_at)
   VALUES ('admin', '<哈希>', '<盐>', 'admin', 0, 6, datetime('now'))"
```

密码哈希用 PBKDF2-SHA256（10 万次迭代）。更简单的办法是用后台的注册功能注册一个账号，
再手动把 `role` 改成 `admin`、`user_type` 改成 `0`。

## 下一步

- [完整部署指南](/guide/deploy) —— 自动部署、回滚、域名、常见问题
- [接口文档](/reference/api) —— 两层 API 的约定
- [安全说明](/guide/security) —— 已实施措施与已知限制
