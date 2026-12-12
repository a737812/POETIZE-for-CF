<template>
  <div>
    <slot name="paper" :content="content"></slot>
  </div>
</template>
<script>
  /**
   * 打字机 —— 纯 CSS 实现
   *
   * 原来这里用 setTimeout + setInterval 逐字 slice 文本，
   * 每 100ms 加/减一个字，3s 停顿，无限循环。问题：
   *   1. 定时器一直在跑，即使页面不可见
   *   2. 静态 HTML 里只有空光标，禁用 JS / 爬虫读不到诗句
   *
   * 现在直接输出完整文本，逐字显现交给 index.vue 的 .typewriter
   * CSS 动画（width + steps）。静态 HTML 里文字完整存在。
   * 内容仍由父组件点击时动态换（这句诗必须走 JS fetch）。
   */
  export default {
    props: {
      printerInfo: { type: String, default: "" },
      duration: { type: Number, default: 100 },
      delay: { type: Number, default: 3000 },
      working: { type: Boolean, default: true },
      once: { type: Boolean, default: false }
    },
    data() {
      return { content: this.printerInfo }
    },
    watch: {
      printerInfo(newVal) { this.content = newVal }
    }
  };
</script>
