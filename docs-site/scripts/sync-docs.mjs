/**
 * 把仓库根目录 docs/*.md 同步到 docs-site 对应页面。
 *
 * 来源只有一份：docs/。docs-site 下的页面都是构建产物级别的副本，
 * 由这个脚本从 docs/ 重新生成，避免两处手工维护导致内容不一致。
 *
 * 用法：node scripts/sync-docs.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** docs 源文件 → docs-site 页面 + 页面标题 */
const MAP = [
  ['docs/DEPLOY.md',   'docs-site/guide/deploy.md',   '完整部署指南'],
  ['docs/MAIL.md',     'docs-site/guide/mail.md',     '邮件服务'],
  ['docs/ASSETS.md',   'docs-site/guide/assets.md',   '图片资源'],
  ['docs/SECURITY.md', 'docs-site/guide/security.md', '安全说明'],
  ['docs/API.md',      'docs-site/reference/api.md',  '接口文档'],
]

/** 页面的内部链接重写（md 相对路径 → 站点路由） */
const LINKS = {
  'API.md':      '/reference/api',
  'DEPLOY.md':   '/guide/deploy',
  'MAIL.md':     '/guide/mail',
  'ASSETS.md':   '/guide/assets',
  'SECURITY.md': '/guide/security',
}

function fixLinks(md) {
  for (const [file, route] of Object.entries(LINKS)) {
    md = md.replaceAll(`](${file})`, `](${route})`)
    md = md.replaceAll(`](./${file})`, `](${route})`)
    md = md.replaceAll(`](docs/${file})`, `](${route})`)
  }
  return md
}

/** 去掉一级标题：VitePress 用 frontmatter 的 title 渲染 h1 */
function stripH1(md) {
  const out = []
  let removed = false
  for (const line of md.split('\n')) {
    if (!removed && /^#\s+\S/.test(line)) {
      removed = true
      continue
    }
    out.push(line)
  }
  return out.join('\n').replace(/^\n+/, '')
}

let n = 0
for (const [src, dst, title] of MAP) {
  let md = await readFile(path.join(ROOT, src), 'utf8')
  md = stripH1(md)
  md = fixLinks(md)
  await writeFile(path.join(ROOT, dst), `---\ntitle: ${title}\n---\n\n${md}`)
  console.log(`  ✓ ${src} → ${dst}`)
  n++
}
console.log(`[sync-docs] 完成，同步 ${n} 个页面`)
