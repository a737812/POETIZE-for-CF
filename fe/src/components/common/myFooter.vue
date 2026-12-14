<template>
  <div class="myFooter-wrap" v-show="showFooter">
    <div class="myFooter">
      <div class="footer-title">© 2026 SourcePower Blog · 由 SourcePower 驱动</div>
      <!--
        底部只放组织与备案的身份链接（可点击文字，不暴露裸 URL）。
        数字国度备案为本组织自建的虚构登记体系，非工信部备案。
      -->
      <div class="footer-links">
        <a href="https://sprx.us.ci" target="_blank" rel="noopener">SourcePower</a>
        <span class="sep">·</span>
        <a href="https://search.sprx.us.ci" target="_blank" rel="noopener">源能搜索</a>
        <span class="sep">·</span>
        <a href="https://govt.kz.ci/c/DNS-2026-0002" target="_blank" rel="noopener">数字国度 DNS-2026-0002</a>
      </div>
    </div>
  </div>
</template>

<script>
  export default {
    props: { showFooter: { type: Boolean, default: true } },
    data() { return {} }
  }
</script>

<style scoped>
  .myFooter-wrap {
    user-select: none;
    animation: hideToShow 2s;
  }
  .myFooter {
    border-radius: 1.5rem 1.5rem 0 0;
    background: var(--gradientBG);
    text-align: center;
    color: var(--white);
    background-size: 300% 300%;
    animation: gradientBG 10s ease infinite;
  }
  .footer-title {
    padding-top: 12px;
    font-size: 14px;
    letter-spacing: 0.02em;
  }
  .footer-links {
    padding: 8px 12px 14px;
    font-size: 13px;
    line-height: 1.9;
  }
  .footer-links a {
    color: #6fa8ff;
    text-decoration: none;
    transition: color 0.2s ease;
  }
  .footer-links a:hover {
    color: #a8c8ff;
    text-decoration: underline;
  }
  .footer-links .sep {
    margin: 0 8px;
    opacity: 0.5;
  }
</style>
