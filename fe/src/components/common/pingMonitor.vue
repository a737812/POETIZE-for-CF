<template>
  <!--
    本站服务连通性监测（自托管）。
    每 30 秒探测一次后端 API，记录延迟与成功率，右侧用柱状图展示最近 20 次结果。
    不再依赖任何第三方监控服务。
  -->
  <div class="ping-monitor">
    <div class="ping-monitor__head">
      <i class="el-icon-monitor"></i>
      <span>本站服务连通性监测</span>
      <span class="ping-monitor__time" v-if="lastUpdate">{{ lastUpdate }} 更新</span>
    </div>

    <div class="ping-monitor__body" @click="probe">
      <div class="pm-row">
        <div class="pm-dot" :class="online ? 'on' : 'off'"></div>
        <div class="pm-main">
          <b>{{ online ? '服务正常' : '服务不可用' }}</b>
          <span class="pm-ms">{{ lastMs != null ? lastMs + ' ms' : '—' }}</span>
        </div>
        <div class="pm-meta">
          近 {{ history.length }} 次成功率 {{ successRate }}% · 平均 {{ avgMs }} ms
        </div>
      </div>
      <div class="pm-bars">
        <i v-for="(h, i) in history" :key="i"
           :class="h.ok ? 'ok' : 'bad'"
           :style="{ height: barHeight(h.ms) }"
           :title="h.ok ? h.ms + ' ms' : '失败'"></i>
      </div>
    </div>

    <div class="ping-monitor__foot">由 SourcePower 自托管监测 · 每 30 秒探测一次</div>
  </div>
</template>

<script>
  /** 探测目标：后端公开健康接口 */
  const PROBE_URL = 'https://api.sprx.us.ci/api/legacy/webInfo/getWebInfo'
  const INTERVAL_MS = 30 * 1000
  const MAX_POINTS = 20

  export default {
    name: 'pingMonitor',
    data() {
      return {
        history: [],
        lastUpdate: '',
        online: true,
        lastMs: null,
        timer: null
      }
    },
    computed: {
      successRate() {
        if (!this.history.length) return 0
        const ok = this.history.filter(h => h.ok).length
        return Math.round((ok / this.history.length) * 100)
      },
      avgMs() {
        const list = this.history.filter(h => h.ok).map(h => h.ms)
        if (!list.length) return '—'
        return Math.round(list.reduce((a, b) => a + b, 0) / list.length)
      }
    },
    created() {
      this.probe()
    },
    mounted() {
      this.timer = setInterval(this.probe, INTERVAL_MS)
    },
    beforeDestroy() {
      if (this.timer) { clearInterval(this.timer); this.timer = null }
    },
    methods: {
      barHeight(ms) {
        if (ms == null) return '6px'
        return Math.max(6, Math.min(40, Math.round(ms / 25) + 6)) + 'px'
      },
      async probe() {
        const t0 = performance.now()
        let ok = false
        try {
          const ctl = new AbortController()
          const to = setTimeout(() => ctl.abort(), 8000)
          const r = await fetch(PROBE_URL + '?t=' + Date.now(), { signal: ctl.signal, cache: 'no-store' })
          clearTimeout(to)
          ok = r.ok
        } catch (e) {
          ok = false
        }
        const ms = Math.round(performance.now() - t0)
        this.online = ok
        this.lastMs = ok ? ms : null
        this.history.push({ ok, ms })
        if (this.history.length > MAX_POINTS) this.history.shift()
        const d = new Date()
        const p = n => (n < 10 ? '0' + n : '' + n)
        this.lastUpdate = p(d.getHours()) + ':' + p(d.getMinutes())
      },
      reload() { this.probe() }
    }
  }
</script>

<style scoped>
  .ping-monitor {
    margin: 20px 0 0;
    width: 100%;
    box-sizing: border-box;
    background: var(--maxMaxWhiteMask, rgba(255, 255, 255, 0.7));
    border-radius: 10px;
    padding: 16px 18px 12px;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  }
  .ping-monitor__head {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 15px;
    color: var(--fontColor, #4c4948);
    margin-bottom: 12px;
  }
  .ping-monitor__head i { color: var(--themeColor, #49b1f5); }
  .ping-monitor__time {
    margin-left: auto;
    font-size: 12px;
    opacity: 0.6;
  }
  .ping-monitor__body {
    cursor: pointer;
  }
  .pm-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .pm-dot {
    width: 9px; height: 9px; border-radius: 50%; flex: none;
  }
  .pm-dot.on { background: #2ecc71; box-shadow: 0 0 8px #2ecc71; }
  .pm-dot.off { background: #e74c3c; box-shadow: 0 0 8px #e74c3c; }
  .pm-main { display: flex; align-items: baseline; gap: 8px; }
  .pm-main b { font-size: 15px; color: var(--fontColor, #4c4948); font-weight: 600; }
  .pm-ms {
    font-family: ui-monospace, Menlo, Consolas, monospace;
    font-size: 13px; color: var(--themeColor, #49b1f5);
  }
  .pm-meta {
    margin-left: auto;
    font-size: 12px;
    opacity: 0.65;
    color: var(--fontColor, #4c4948);
  }
  .pm-bars {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    height: 46px;
    margin-top: 12px;
    padding: 0 2px;
  }
  .pm-bars i {
    flex: 1;
    min-width: 3px;
    border-radius: 2px;
    transition: height 0.3s ease;
    opacity: 0.85;
  }
  .pm-bars i.ok { background: linear-gradient(180deg, #49b1f5, #2ecc71); }
  .pm-bars i.bad { background: #e74c3c; }
  .ping-monitor__foot {
    margin-top: 10px;
    text-align: center;
    font-size: 12px;
    color: var(--fontColor, #4c4948);
    opacity: 0.55;
  }
  @media screen and (max-width: 768px) {
    .ping-monitor { margin: 15px 0 0; padding: 12px 12px 10px; }
    .ping-monitor__head { font-size: 14px; }
    .pm-meta { width: 100%; margin-left: 0; margin-top: 4px; }
  }
</style>
