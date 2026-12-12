<template>
  <!--
    网站连通性监控面板。

    数据来源是 vps789.com 提供的 24 小时实时 ping 检测图，
    该图每 20 分钟更新一次。这里做三件事：
      1. 图下方标注来源（感谢 vps789.com）
      2. 每 20 分钟自动刷新一次，带时间戳参数绕过缓存
         （源站返回 Cache-Control: private，不带参数会一直读旧图）
      3. 加载失败时显示可点击重试的占位，不留白
  -->
  <div class="ping-monitor">
    <div class="ping-monitor__head">
      <i class="el-icon-monitor"></i>
      <span>本站 24 小时连通性监测</span>
      <span class="ping-monitor__time" v-if="lastUpdate">{{ lastUpdate }} 更新</span>
    </div>

    <div class="ping-monitor__body" @click="reload">
      <img
        v-if="!failed"
        :src="imgSrc"
        alt="本站 24 小时实时 ping 延迟检测图"
        class="ping-monitor__img"
        @error="failed = true"
        @load="failed = false"
      />
      <div v-else class="ping-monitor__fail">
        <i class="el-icon-refresh"></i>
        <span>图表加载失败，点击重试</span>
      </div>
    </div>

    <div class="ping-monitor__foot">
      感谢
      <a href="https://vps789.com" target="_blank" rel="noopener noreferrer">vps789.com</a>
      提供的检测服务
    </div>
  </div>
</template>

<script>
  /** 检测图地址（vps789 的公开视图页，直接返回 PNG） */
  const PING_URL = 'https://vps789.com/public/view3/145557'
  /** 源图 20 分钟更新一次，这里按同样节奏刷新 */
  const REFRESH_MS = 20 * 60 * 1000

  export default {
    name: 'pingMonitor',
    data() {
      return {
        imgSrc: '',
        failed: false,
        lastUpdate: '',
        timer: null
      }
    },
    created() {
      this.refresh()
    },
    mounted() {
      this.timer = setInterval(this.refresh, REFRESH_MS)
    },
    beforeDestroy() {
      if (this.timer) {
        clearInterval(this.timer)
        this.timer = null
      }
    },
    methods: {
      refresh() {
        /* 带时间戳：源站是 Cache-Control: private，不加参数浏览器会复用旧图 */
        this.imgSrc = PING_URL + '?t=' + Date.now()
        const d = new Date()
        const p = n => (n < 10 ? '0' + n : '' + n)
        this.lastUpdate = p(d.getHours()) + ':' + p(d.getMinutes())
        this.failed = false
      },
      reload() {
        if (this.failed) this.refresh()
      }
    }
  }
</script>

<style scoped>
  /**
   * 放在首页文章列表下方、页脚上方，跟随主区域宽度铺满。
   * 上方留出与文章卡片的间距，下方不留（紧邻页脚区域）。
   */
  .ping-monitor {
    margin: 20px 0 0;
    width: 100%;
    box-sizing: border-box;
    background: var(--maxMaxWhiteMask, rgba(255, 255, 255, 0.7));
    border-radius: 10px;
    padding: 16px 18px 12px;
    box-shadow: 0 2px 12px rgba(0, 34, 77, 0.06);
  }

  .ping-monitor__head {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    font-weight: 600;
    color: var(--fontColor, #4c4948);
    margin-bottom: 12px;
  }

  .ping-monitor__time {
    margin-left: auto;
    font-size: 12px;
    font-weight: 400;
    color: var(--fontColor, #4c4948);
    opacity: 0.55;
  }

  .ping-monitor__body {
    min-height: 120px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .ping-monitor__img {
    width: 100%;
    height: auto;
    display: block;
    border-radius: 6px;
  }

  .ping-monitor__fail {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 30px 0;
    font-size: 13px;
    color: var(--fontColor, #4c4948);
    opacity: 0.6;
    cursor: pointer;
  }

  .ping-monitor__fail i {
    font-size: 22px;
  }

  .ping-monitor__foot {
    margin-top: 10px;
    text-align: center;
    font-size: 12px;
    color: var(--fontColor, #4c4948);
    opacity: 0.6;
  }

  .ping-monitor__foot a {
    color: var(--themeColor, #49b1f5);
    text-decoration: none;
  }

  .ping-monitor__foot a:hover {
    text-decoration: underline;
  }

  /* 手机端收紧留白 */
  @media screen and (max-width: 768px) {
    .ping-monitor {
      margin: 15px 0 0;
      padding: 12px 12px 10px;
    }
    .ping-monitor__head {
      font-size: 14px;
    }
  }
</style>
