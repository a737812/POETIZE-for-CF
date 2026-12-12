import { defineConfig } from 'vitepress'

export default defineConfig({
  lang: 'zh-CN',
  title: 'POETIZE for CF',
  description: 'POETIZE 博客系统的 Cloudflare 化部署文档：架构、部署、接口与安全',

  // 部署在 docs.lwsnb.eu.cc 根路径
  base: '/',

  head: [
    ['link', { rel: 'icon', href: '/logo.svg' }],
    ['meta', { name: 'theme-color', content: '#42b883' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'POETIZE for CF' }],
  ],

  // 生成 sitemap.xml，便于搜索引擎收录
  sitemap: {
    hostname: 'https://docs.lwsnb.eu.cc'
  },

  themeConfig: {
    logo: '/logo.svg',

    nav: [
      { text: '指南', link: '/guide/intro' },
      { text: '部署', link: '/guide/deploy' },
      { text: '接口', link: '/reference/api' },
      { text: '博客', link: 'https://www.lwsnb.eu.cc' },
    ],

    sidebar: {
      '/guide/': [
        {
          text: '开始',
          items: [
            { text: '项目介绍', link: '/guide/intro' },
            { text: '快速开始', link: '/guide/quickstart' },
          ]
        },
        {
          text: '部署',
          items: [
            { text: '完整部署指南', link: '/guide/deploy' },
            { text: '邮件服务', link: '/guide/mail' },
            { text: '图片资源', link: '/guide/assets' },
          ]
        },
        {
          text: '运维',
          items: [
            { text: '安全说明', link: '/guide/security' },
          ]
        }
      ],
      '/reference/': [
        {
          text: '参考',
          items: [
            { text: '接口文档', link: '/reference/api' },
          ]
        }
      ]
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/lws666/POETIZE-for-CF' }
    ],

    footer: {
      message: '基于 AGPL-3.0 发布',
      copyright: 'Copyright © 2026 洛神的博客'
    },

    outline: { label: '本页目录', level: [2, 3] },

    docFooter: { prev: '上一篇', next: '下一篇' },

    lastUpdated: {
      text: '最后更新',
      formatOptions: { dateStyle: 'short', timeStyle: 'short' }
    },

    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索文档', buttonAriaLabel: '搜索文档' },
          modal: {
            noResultsText: '没有找到结果',
            resetButtonTitle: '清除条件',
            footer: {
              selectText: '选择',
              navigateText: '切换',
              closeText: '关闭'
            }
          }
        }
      }
    },

    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '主题',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式'
  }
})
