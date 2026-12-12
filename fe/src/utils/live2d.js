/*
 * Live2D Widget
 * https://github.com/stevenjoezhang/live2d-widget
 */


import constant from "./constant";


// 注意：live2d_path 参数应使用绝对路径
const live2d_path = constant.live2d_path;

/**
 * 加载 waifu.css / live2d.min.js
 *
 * 移动端跳过 Live2D：
 *   Live2D 要创建 WebGL 上下文，手机上要么不支持、要么上下文数量受限，
 *   实测反复报 "Failed to create WebGL context"，看板娘画不出来还在后台
 *   不停重试，占满主线程 —— 表现就是顶部栏、导航按钮点了没反应/卡一下。
 *   手机端本来就把它缩得很小，直接不加载，交互立刻流畅。
 *
 * 判定：优先用 UA（Via 等「电脑模式」只改 UA 不改 screen.width，
 *   所以同时看 UA 和触屏+窄屏，任一命中就在手机上跳过）。
 */
function isMobileDevice() {
  var ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Windows Phone|Mobile|Silk|BlackBerry/i.test(ua)) return true;
  // 触屏 + 窄屏也算手机（兼容只改了 UA 或只改了屏幕的情况）
  if (('ontouchstart' in window) && Math.min(screen.width, window.innerWidth) <= 820) return true;
  return false;
}

if (!isMobileDevice()) {
  Promise.all([
    loadExternalResource(live2d_path + "waifu.css", "css"),
    loadExternalResource(live2d_path + "live2d.min.js", "js")
  ]).then(() => {
    initWidget({
      waifuPath: constant.baseURL + constant.waifuPath,
      cdnPath: constant.cdnPath
    });
  }).catch(() => {});
}

// 封装异步加载资源的方法
function loadExternalResource(url, type) {
  return new Promise((resolve, reject) => {
    let tag;

    if (type === "css") {
      tag = document.createElement("link");
      tag.rel = "stylesheet";
      tag.href = url;
    } else if (type === "js") {
      tag = document.createElement("script");
      tag.src = url;
    }

    if (tag) {
      tag.onload = () => resolve(url);
      tag.onerror = () => reject(url);
      document.head.appendChild(tag);
    }
  });
}

function initWidget(config) {
  document.body.insertAdjacentHTML("beforeend", `<div id="waifu-toggle">
			<span>看板娘</span>
		</div>`);
  const toggle = document.getElementById("waifu-toggle");
  toggle.addEventListener("click", () => {
    toggle.classList.remove("waifu-toggle-active");
    if (toggle.getAttribute("first-time")) {
      loadWidget(config);
      toggle.removeAttribute("first-time");
    } else {
      localStorage.removeItem("waifu-display");
      document.getElementById("waifu").style.display = "";
      setTimeout(() => {
        document.getElementById("waifu").style.bottom = 0;
      }, 0);
    }
  });
  if (localStorage.getItem("waifu-display") && Date.now() - localStorage.getItem("waifu-display") <= 86400000) {
    toggle.setAttribute("first-time", true);
    setTimeout(() => {
      toggle.classList.add("waifu-toggle-active");
    }, 0);
  } else {
    loadWidget(config);
  }
}

function loadWidget(config) {
  // 配置路径
  let {waifuPath, cdnPath} = config;
  if (!cdnPath.endsWith("/")) cdnPath += "/";
  let modelList, idx = 0;

  // 插入html
  localStorage.removeItem("waifu-display");
  localStorage.removeItem("waifu-text");
  document.body.insertAdjacentHTML("beforeend", `<div id="waifu">
			<div id="waifu-tips"></div>
			<iframe id="live2d-frame" scrolling="no" frameborder="0"></iframe>
      <!-- 工具 -->
			<div id="waifu-tool">
				<span class="fa fa-lg fa-comment" data-tip="换一句话" aria-label="换一句话"></span>
				<span class="fa fa-lg fa-street-view" data-tip="换一个模型" aria-label="换一个模型"></span>
				<span class="fa fa-lg fa-mouse-pointer" data-tip="开关点击特效" aria-label="开关点击特效"></span>
				<span class="fa fa-lg fa-times" data-tip="隐藏看板娘（24 小时）" aria-label="隐藏看板娘"></span>
			</div>
		</div>`);
  setTimeout(() => {
    document.getElementById("waifu").style.bottom = 0;
  }, 0);

  // 检测用户活动状态，并在空闲时显示消息
  let userAction = false,
    userActionTimer,
    messageTimer,
    messageArray = [
      "我是一个特别固执的人，我从来不会在意别人跟我说什么，让我去做，让我去怎么做，我不管。如果，你也可以像我一样，那我觉得，这件事情，太酷辣!!!",
      "我厉害，你给我大拇哥！",
      "那些说我们的网站土的人，说抄袭的人，说我们文章拉的人，说我吃饱了撑的人，你给我大拇哥！",
      "好久不见，日子过得好快呢……",
      "嘤嘤嘤～",
      "嗨～快来逗我玩吧！",
      "退、退、退",
      "很喜欢上班，有种上坟的感觉。",
      "很喜欢放假，有种刑满释放的感觉。",
      "很喜欢看评论，有一种批阅奏折的感觉。",
      "很喜欢发工资，有一种领低保的感觉。",
      "记得把我加入 Adblock 白名单哦！"
    ];
  window.addEventListener("mousemove", () => userAction = true);
  window.addEventListener("keydown", () => userAction = true);
  setInterval(() => {
    if (userAction) {
      userAction = false;
      clearInterval(userActionTimer);
      userActionTimer = null;
    } else if (!userActionTimer) {
      userActionTimer = setInterval(() => {
        showMessage(randomSelection(messageArray), 6000, 9);
      }, 20000);
    }
  }, 1000);

  // 监听器
  (function registerEventListener() {
    document.querySelector("#waifu-tool .fa-comment").addEventListener("click", showHitokoto);
    document.querySelector("#waifu-tool .fa-street-view").addEventListener("click", loadRandModel);
    document.querySelector("#waifu-tool .fa-mouse-pointer").addEventListener("click", changeMouseAnimation);
    document.querySelector("#waifu-tool .fa-times").addEventListener("click", () => {
      localStorage.setItem("waifu-display", Date.now());
      showMessage("愿你有一天能与重要的人重逢。", 2000, 11);
      document.getElementById("waifu").style.bottom = "-500px";
      setTimeout(() => {
        document.getElementById("waifu").style.display = "none";
        document.getElementById("waifu-toggle").classList.add("waifu-toggle-active");
      }, 3000);
    });

    const devtools = () => {
    };
    console.log("%c", devtools);
    devtools.toString = () => {
      showMessage("哈哈，你打开了控制台，是想要看看我的小秘密吗？", 6000, 9);
    };
    window.addEventListener("copy", () => {
      showMessage("你都复制了些什么呀，转载要记得加上出处哦！", 6000, 9);
    });
    window.addEventListener("visibilitychange", () => {
      if (!document.hidden) showMessage("哇，你终于回来了～", 6000, 9);
    });

    localStorage.setItem("showMouseAnimation", "1");
    document.querySelector("body").addEventListener("click", mouseAnimation);
  })();

  // 欢迎页
  (function welcomeMessage() {
    let text;
    if (location.pathname === "/") { // 如果是主页
      const now = new Date().getHours();
      if (now > 5 && now <= 7) text = "早上好！一日之计在于晨，美好的一天就要开始了。";
      else if (now > 7 && now <= 11) text = "上午好！工作顺利嘛，不要久坐，多起来走动走动哦！";
      else if (now > 11 && now <= 13) text = "中午了，工作了一个上午，现在是午餐时间！";
      else if (now > 13 && now <= 17) text = "午后很容易犯困呢，今天的运动目标完成了吗？";
      else if (now > 17 && now <= 19) text = "傍晚了！窗外夕阳的景色很美丽呢，最美不过夕阳红～";
      else if (now > 19 && now <= 21) text = "晚上好，今天过得怎么样？";
      else if (now > 21 && now <= 23) text = ["已经这么晚了呀，早点休息吧，晚安～", "深夜时要爱护眼睛呀！"];
      else text = "你是夜猫子呀？这么晚还不睡觉，明天起的来嘛？";
    } else if (document.referrer !== "") {
      const referrer = new URL(document.referrer),
        domain = referrer.hostname.split(".")[1];
      if (location.hostname === referrer.hostname) text = `欢迎阅读<span>「${document.title.split(" - ")[0]}」</span>`;
      else if (domain === "baidu") text = `Hello！来自 百度搜索 的朋友<br>你是搜索 <span>${referrer.search.split("&wd=")[1].split("&")[0]}</span> 找到的我吗？`;
      else if (domain === "so") text = `Hello！来自 360搜索 的朋友<br>你是搜索 <span>${referrer.search.split("&q=")[1].split("&")[0]}</span> 找到的我吗？`;
      else if (domain === "google") text = `Hello！来自 谷歌搜索 的朋友<br>欢迎阅读<span>「${document.title.split(" - ")[0]}」</span>`;
      else text = `Hello！来自 <span>${referrer.hostname}</span> 的朋友`;
    } else {
      text = `欢迎阅读<span>「${document.title.split(" - ")[0]}」</span>`;
    }
    showMessage(text, 7000, 8);
  })();

  /**
   * 初始化模型。
   *
   * 注意：这里原来是 IIFE，在文件中部立即执行。
   * 但 MODEL_POOL 用 const 定义在它下方 —— const 不在提升范围内，
   * IIFE 执行时 MODEL_POOL 处于暂时性死区（TDZ），
   * 访问 .length 直接抛 "Cannot read properties of undefined"。
   *
   * 改成函数声明（声明会提升），在文件末尾所有定义完成后再调用。
   */
  function initModel() {
    let modelId = localStorage.getItem("modelId");
    if (modelId === null) {
      // 首次访问加载 指定模型 的 指定材质
      modelId = 0; // 模型 ID（默认 Pio，本地轻量萝莉）
    }
    loadModel(modelId);
    fetch(waifuPath)
      .then(response => response.json())
      .then(result => {
        window.addEventListener("mouseover", event => {
          for (let {selector, text} of result.mouseover) {
            if (!event.target.matches(selector)) continue;
            text = randomSelection(text);
            text = text.replace("{text}", event.target.innerText);
            showMessage(text, 4000, 8);
            return;
          }
        });
        window.addEventListener("click", event => {
          for (let {selector, text} of result.click) {
            if (!event.target.matches(selector)) continue;
            text = randomSelection(text);
            text = text.replace("{text}", event.target.innerText);
            showMessage(text, 4000, 8);
            return;
          }
        });
        result.seasons.forEach(({date, text}) => {
          const now = new Date(),
            after = date.split("-")[0],
            before = date.split("-")[1] || after;
          if ((after.split("/")[0] <= now.getMonth() + 1 && now.getMonth() + 1 <= before.split("/")[0]) && (after.split("/")[1] <= now.getDate() && now.getDate() <= before.split("/")[1])) {
            text = randomSelection(text);
            text = text.replace("{year}", now.getFullYear());
            messageArray.push(text);
          }
        });
      });
  }

  // 模型集合
  async function loadModelList() {
    const response = await fetch(`${cdnPath}model_list.json`);
    modelList = await response.json();
  }

  /**
   * 精选模型池（"换一个模型"按钮在这几个之间轮换）
   *
   * 挑选标准：
   *   1. 二次元、好看，角色有一定知名度
   *   2. 风格保守 —— 微信分享时会抓页面截图做预览卡片，
   *      暴露形象有被判敏感内容、触发风控的风险
   *
   * 排除掉的：
   *   vert_normal / Tia  → 深 V 露胸，不保守
   *   blanc_classic      → 裙子极短
   *   neptune_classic    → 露脐
   */
  const MODEL_POOL = [
    // 全部本地化到 public/live2d-model/，不走 CDN。
    // 原来从 jsDelivr 拉模型，单个 2~3MB 经常 8 秒才出来，甚至加载不出来。
    // 本地化后从本站直接读，1 秒内出图。只留最保守、最轻的两个萝莉：
    'Potion-Maker/Pio',          // 女巫帽紫发萝莉，671KB，全身包裹
    'KantaiCollection/murakumo'  // 舰C 岛风，水手服，1.1MB，保守
  ]

  /**
   * 渲染模型 —— 用 iframe 隔离
   *
   * 为什么不能直接重复调用 loadlive2d()：
   *   live2d.min.js 里的 loadlive2d 是个闭包函数，
   *   内部变量 C 缓存了 canvas 引用，每次调用还会往 window
   *   上挂 click/mousemove/touchstart 等监听器，从不移除。
   *
   *   实测现象：同一个 canvas 上连续切换模型，
   *   第 1、2 次正常，第 3 次开始画面全白
   *   （dataURL 长度恒定 21030，说明画布是空的）。
   *   即便把 canvas 元素整个换掉也不行 —— 闭包里的 C 还指着旧元素。
   *   释放 WebGL 上下文（WEBGL_lose_context）同样无效。
   *
   * 方案：把模型放进 iframe。每次切换直接换一个新 iframe，
   *   里面有全新的 canvas、全新的 window、全新的 loadlive2d，
   *   旧实例随 iframe 一起销毁，WebGL 资源和监听器一并回收。
   */
  /**
   * 渲染模型 —— 用 iframe 隔离
   *
   * 为什么不能直接重复调用 loadlive2d()：
   *   live2d.min.js 里的 loadlive2d 是闭包函数，内部变量缓存了 canvas 引用，
   *   每次调用还会往 window 挂 click/mousemove/touch 监听器且从不移除。
   *   实测：同一个 canvas 上连续切换，第 3 次开始画面全白
   *   （dataURL 恒为 21030 字节 = 空白）。换 canvas 元素、释放 WebGL 上下文都无效。
   *
   * 方案：模型跑在 iframe 里，每次切换重建整个 iframe，
   *   旧实例连同 WebGL 上下文和监听器一起销毁。
   *
   * 注意：用 document.write 而不是 srcdoc。
   *   srcdoc 里内联 <script> 在某些浏览器解析下会被吞掉，
   *   表现为 iframe 空白且控制台报 undefined.length。
   */
  /**
   * 渲染模型 —— 用 iframe 隔离
   *
   * 为什么不能直接重复调用 loadlive2d()：
   *   live2d.min.js 的 loadlive2d 是闭包函数，内部缓存了 canvas 引用，
   *   每次调用还往 window 挂监听器且从不移除。
   *   实测同一 canvas 连切 3 次后画面全白（dataURL 恒 21030 = 空白），
   *   换 canvas 元素、释放 WebGL 上下文均无效。
   *
   * 方案：模型跑在 iframe 里，每次切换重建整个 iframe。
   *
   * 实现要点（踩过的坑）：
   *   1. 不能用 srcdoc —— 内联 script 会被吞。
   *   2. 不能直接 document.write —— 新建 iframe 处于 about:blank，
   *      文档尚未就绪，写入会被丢弃（实测 hasCanvas=false, scripts=0）。
   *
   *   正确做法：先给 iframe 一个 src="about:blank"，等它的 load 事件
   *   触发后再写内容；此时文档已就绪，document.write 正常生效。
   */
  /**
   * 渲染模型 —— 用 iframe 隔离
   *
   * 为什么不能复用同一个 canvas：
   *   live2d.min.js 的 loadlive2d 是闭包函数，内部缓存 canvas 引用，
   *   每次调用还给 window 挂监听器且从不移除。
   *   实测同一 canvas 连切 3 次后画面全白（dataURL 恒 21030 = 空白）。
   *
   * 为什么用 iframe：
   *   每次切换重建整个 iframe，旧实例的 WebGL 上下文、事件监听、
   *   模型资源随 iframe 一起销毁，不会累积。
   *
   * 实现要点（三个坑都踩过）：
   *   1. 不能用 srcdoc —— 内联 <script> 会被吞掉。
   *   2. document.write 必须在 iframe 文档就绪后调用。
   *      新建 iframe 同步处于 about:blank 且 readyState=complete，
   *      但 load 事件是在插入 DOM 后才派发的 ——
   *      所以必须先 addEventListener，再 appendChild / replaceWith。
   *   3. 只写一次。document.write 会覆盖整个文档，
   *      重复调用会把已加载的 Live2D 脚本冲掉。
   */
  /**
   * 渲染模型 —— 用 iframe 隔离
   *
   * 为什么不能复用同一个 canvas：
   *   live2d.min.js 的 loadlive2d 是闭包函数，内部缓存 canvas 引用，
   *   每次调用还给 window 挂监听器且从不移除。
   *   实测同一 canvas 连切 3 次后画面全白（dataURL 恒 21030 = 空白），
   *   换 canvas 元素、释放 WebGL 上下文都无效。
   *
   * 为什么用 iframe：
   *   每次切换重建 iframe，旧实例的 WebGL 上下文、监听器、
   *   模型资源随 iframe 一起销毁，不会累积到上限。
   *
   * 实现要点（四个坑，都实测过）：
   *   1. srcdoc 里内联 <script> 会被吞 —— 不能用。
   *   2. document.write 在「已被 about:blank 初始化过」的 iframe 上无效，
   *      docBody 恒为 0。 —— 不能用。
   *   3. 必须用 DOM API 逐个创建节点并 append，浏览器才会执行插入的 script。
   *   4. 插入 script 前要把 boot 函数挂到 iframe 的 window 上，
   *      否则 script 内部找不到依赖。
   */
  /**
   * 渲染模型 —— iframe + 独立静态页
   *
   * 演进过程（每一步都实测过，别再退回去）：
   *
   *   1. 同一 canvas 反复调 loadlive2d() —— 不行。
   *      loadlive2d 是闭包函数，内部缓存 canvas 引用，
   *      还给 window 挂监听器且从不移除。
   *      第 3 次起画面全白（dataURL 恒 21030 = 空白）。
   *
   *   2. 换掉 canvas 元素 —— 不行，闭包里的引用还指着旧的。
   *
   *   3. iframe + document.write / srcdoc —— 不行。
   *      srcdoc 会吞内联 script；document.write 在已初始化的
   *      about:blank 文档上 docBody 恒为 0。
   *
   *   4. iframe + DOM API 动态建节点 —— 部分可用。
   *      canvas 和 script 都成功插入，loadlive2d 也正常返回，
   *      但循环创建 WebGL 上下文，浏览器配额（约 16 个）
   *      很快耗尽，画面停滞。
   *
   *   5. 【当前方案】iframe 指向一个真实的静态页
   *      /live2d-view/?m=<modelUrl>
   *      每次切换只改 src，浏览器按正常导航加载新文档，
   *      WebGL 上下文随旧文档整体销毁，不累积。
   *
   * 换来的是最稳的行为：无论切多少次，每个模型都能画出来。
   */
  function renderModel(modelUrl) {
    const old = document.getElementById("live2d-frame");
    if (!old) return;

    const viewer = constant.webURL + "/live2d-view/?m=" + encodeURIComponent(modelUrl);

    const frame = document.createElement("iframe");
    frame.id = "live2d-frame";
    frame.setAttribute("scrolling", "no");
    frame.setAttribute("frameborder", "0");
    frame.style.cssText = "width:100%;height:100%;border:0;display:block;background:transparent;";
    frame.src = viewer;

    old.replaceWith(frame);
  }

  // 载入模型
  async function loadModel(modelId, message) {
    /**
     * 修复：原来这里把 target 写死成 "Potion-Maker/Pio"，
     * 导致点「换一个模型」时 modelId 变了但加载的永远是同一个，
     * 表现就是「换不了模型」。
     *
     * 现在按 modelId 从 MODEL_POOL 取。
     */
    localStorage.setItem("modelId", modelId);
    showMessage(message, 4000, 10);

    const idx = Math.abs(Number(modelId) || 0) % MODEL_POOL.length;
    const target = MODEL_POOL[idx];

    renderModel(`${constant.webURL}/live2d-model/${target}/index.json`);
  }

  // 换肤
  /**
   * 「换一个模型」按钮
   *
   * 原来是在 model_list.json 里 randomSelection —— 那个列表里有
   * 5 个萝莉向模型，风格不统一也不够保守。
   * 现在改成在 MODEL_POOL 里轮换。
   */
  async function loadRandModel() {
    const modelId = Number(localStorage.getItem("modelId")) || 0;
    const next = (modelId + 1) % MODEL_POOL.length;
    loadModel(next, "我的新衣服好看嘛？");
  }

  // 换人
  async function loadOtherModel() {
    let modelId = Number(localStorage.getItem("modelId")) || 0;
    const index = (modelId + 1) % MODEL_POOL.length;
    loadModel(index, "换个造型～");
  }

  // 转换鼠标动画
  function changeMouseAnimation() {
    if (localStorage.getItem("showMouseAnimation") === "0") {
      localStorage.setItem("showMouseAnimation", "1");
      document.querySelector("body").addEventListener("click", mouseAnimation);
      showMessage("哈哈，要牢记社会主义核心价值观哦！", 6000, 9);
    } else {
      localStorage.setItem("showMouseAnimation", "0");
      document.querySelector("body").removeEventListener("click", mouseAnimation);
      showMessage("今天你爱国了吗？", 6000, 9);
    }
  }

  // 鼠标动画
  function mouseAnimation(e) {
    let list = new Array("富强", "民主", "文明", "和谐", "自由", "平等", "公正", "法治", "爱国", "敬业", "诚信", "友善");
    let span = $("<span>").text(list[idx]);
    idx = (idx + 1) % list.length;
    let x = e.pageX, y = e.pageY;
    span.css({
      "z-index": 1000,
      "top": y - 20,
      "left": x,
      "position": "absolute",
      "pointer-events": "none",
      "font-weight": "bold",
      "color": "#ff6651"
    });
    $("body").append(span);
    span.animate({"top": y - 180, "opacity": 0}, 1500, function () {
      span.remove();
    });
  }

  // 随机选择
  function randomSelection(obj) {
    return Array.isArray(obj) ? obj[Math.floor(Math.random() * obj.length)] : obj;
  }

  // 随机词
  function showHitokoto() {
    // 增加 hitokoto.cn 的 API
    fetch(constant.hitokoto)
      .then(response => response.json())
      .then(result => {
        const text = `这句一言来自 <span>「${result.from}」</span>，是 <span>${result.creator}</span> 在 hitokoto.cn 投稿的。`;
        showMessage(result.hitokoto, 6000, 9);
        setTimeout(() => {
          showMessage(text, 4000, 9);
        }, 6000);
      });
  }

  // 显示消息
  function showMessage(text, timeout, priority) {
    if (!text || (localStorage.getItem("waifu-text") && localStorage.getItem("waifu-text") > priority)) return;
    if (messageTimer) {
      clearTimeout(messageTimer);
      messageTimer = null;
    }
    text = randomSelection(text);
    localStorage.setItem("waifu-text", priority);
    const tips = document.getElementById("waifu-tips");
    tips.innerHTML = text;
    tips.classList.add("waifu-tips-active");
    messageTimer = setTimeout(() => {
      localStorage.removeItem("waifu-text");
      tips.classList.remove("waifu-tips-active");
    }, timeout);
  }
  // 所有定义完成后启动 —— 必须在 MODEL_POOL / renderModel 之后
  initModel()

}
