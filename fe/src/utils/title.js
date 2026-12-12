/**
 * 标签页失焦提示
 *
 * 原实现把 document.title 缓存在模块加载时（OriginTitile），
 * 但本项目会按路由动态改标题（utils/seo.js），
 * 缓存值永远是启动时那个，切回来就会被改回旧标题。
 *
 * 改成切回来时读取「切换前那一刻」的标题。
 */
let titleTime;
let prevTitle = '';

document.addEventListener('visibilitychange', function () {
  if (document.hidden) {
    prevTitle = document.title;
    clearTimeout(titleTime);
    document.title = 'w(ﾟДﾟ)w 不要走！再看看嘛！';
  } else {
    document.title = '♪(^∇^*)欢迎肥来！';
    titleTime = setTimeout(function () {
      // 恢复成离开前的标题，而不是启动时的旧标题
      document.title = prevTitle || document.title;
    }, 2000);
  }
});
