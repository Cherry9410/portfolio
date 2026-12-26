/* 实习成果页 · 定制脚本
   在 shows/index.html 的挂载点内渲染：项目身份卡、增长趋势图、视频案例墙，并管理弹窗交互。 */
(function () {
  "use strict";

  var BASE = "../portfolio-materials/";
  var FRAMES = BASE + "video/frames/";
  var chartInView = false; // 增长图表是否已进入视口（决定入场动画是否重放）
  var tooltipHover = null; // 悬停中的节点下标
  var tooltipPin = null;   // 点击固定的节点下标
  var tooltipHideTimer = null; // 弹窗隐藏延迟计时器（避免移到相邻节点时闪烁）

  var DATA = {
    projects: [
      {
        id: "huisen",
        name: "快手 · 回森音乐",
        role: "广告创意实习生",
        time: "2025.04 — 2025.10",
        eyebrow: "USER GROWTH",
        summary: "用视频创意验证增长，再把有效的卖点扩展成可持续的内容方法。",
        anchor: "growth",
        panelTitle: "广告创意投放",
        stats: [
          ["58w+", "累计拉新激活"],
          ["6w+", "单周最高拉新"],
          ["39.6%", "单周大盘占比峰值"],
          ["2w+", "官号累计涨粉"],
          ["10w+", "官号爆款视频播放量"]
        ]
      },
      {
        id: "acg",
        name: "快手 · 二次元",
        role: "活动运营实习生",
        time: "2025.10 — 2026.02",
        eyebrow: "VERTICAL CONTENT",
        summary: "从玩法原型到页面上线，串起设计、IP 与内容协作，让活动目标落到用户路径上。",
        anchor: "projects",
        panelTitle: "活动与玩法运营",
        stats: [
          ["5000W", "新年活动 PV"],
          ["70w+", "主推玩法参与人数"],
          ["700W", "话题视频播放量"]
        ]
      }
    ],

    // 回森信息流广告 · 周拉新趋势（周期 / 激活量 / 激活占比% / 登录率%）
    huisenWeeks: [
      ["04.21–04.26", 320, 0.3, 87],
      ["04.28–05.06", 7628, 2, 91],
      ["05.06–05.12", 4068, 1.7, 91],
      ["05.12–05.19", 6320, 3.8, 83],
      ["05.19–05.26", 11062, 7.7, 87],
      ["05.26–06.03", 25911, 11.5, 87],
      ["06.02–06.09", 20266, 12.1, 87],
      ["06.09–06.16", 20444, 15.1, 89],
      ["06.16–06.23", 16121, 11.3, 87],
      ["06.23–06.30", 22886, 14.1, 83],
      ["06.30–07.07", 34439, 15.8, 78],
      ["07.07–07.14", 35255, 15, 77],
      ["07.14–07.21", 52662, 14.9, 77],
      ["07.21–07.28", 38139, 13.8, 73],
      ["07.28–08.04", 40978, 17.5, 75],
      ["08.04–08.11", 43976, 19.3, 71],
      ["08.11–08.18", 40014, 18.1, 69],
      ["08.18–08.25", 52241, 27.4, 86],
      ["09.01–09.08", 17174, 25.7, 92],
      ["09.08–09.15", 14135, 21.6, 89],
      ["09.15–09.22", 14583, 21.6, 88],
      ["10.06–10.13", 41911, 39.6, 85]
    ].map(function (r) {
      return { period: r[0], activations: r[1], share: r[2], login: r[3] };
    }),

    // 5 个高亮节点在周数据中的下标
    highlightIndices: [5, 10, 14, 17, 21],

    huisenMilestones: [
      ["05.26–06.03", "爆款验证", "把“音高线反转”变成可量化的拉新素材。", "单条素材带来 6,346 个拉新，推动单周激活量环比增长 134.2% 至 25,911 人，验证趣味互动卖点具备规模化潜力。"],
      ["06.30–07.07", "模板化扩展", "从一条有效素材，扩展为一套创意模板。", "自创“3 秒＋音高线”“音高游戏”等模板，在保留核心卖点的同时持续更新内容形式，使激活量首次突破 3 万。"],
      ["07.28–08.04", "活动成为增长入口", "以增长目标反推活动赛道设计。", "参与“盛夏嘉年华”四大赛道设计，重点降低用户参与门槛，并提升比赛视频的传播性，让活动成为新的内容增长入口。"],
      ["08.18–08.25", "卖点挖掘与多素材放量", "从“音色测试”中挖掘可持续延展的内容钩子。", "围绕同一卖点开发多个模板，连续产出跑量素材；激活量增长至 52,241 人，登录率同步提升至 86%。"],
      ["10.06–10.13", "爆款逻辑再创作", "不复制爆款形式，而是复用爆款逻辑。", "在“音色测试”有效逻辑基础上创作“拍摄音色”模板，激活占比达到 39.6% 的记录高点。"]
    ],

    // 指标口径
    metricDefs: {
      activations: "完成产品下载并登录的用户数",
      loginRate: "下载后登录用户数占下载用户数的比例，是衡量用户质量的重要指标",
      cost: "单个激活用户的平均获取成本",
      retention: "用户次日留存情况"
    },

    videoCases: [
      {
        id: "tone-test",
        title: "音色测试素材",
        type: "音色测试 · 真人",
        video: BASE + "video/250912-快手-真人+音色-给老婆的保证书-ywr-音色结尾-何柚子.mp4.mp4",
        cover: FRAMES + "tone-test-cover.jpg",
        frames: ["tone-test-frame-1.jpg", "tone-test-frame-2.jpg", "tone-test-frame-3.jpg"],
        explain: {
          title: "素材选择要与卖点强结合",
          design: FRAMES + "tone-test-explain.png"
        },
        metrics: [
          ["9,166", "激活量", "activations"],
          ["82.0%", "登录率", "loginRate"],
          ["16.9", "激活成本", "cost"],
          ["31.0%", "次留", "retention"]
        ],
        insight: "（该案例的解读内容待补充。）",
        link: "https://www.kuaishou.com/profile/3xvp4wsdgm9fy7u",
        linkLabel: "查看更多视频"
      },
      {
        id: "duet",
        title: "双人合唱素材",
        type: "双人合唱 · 特殊音色",
        video: BASE + "video/快手-合唱-笼中鸟-合唱结尾.mp4",
        cover: FRAMES + "duet-cover.jpg",
        frames: ["duet-frame-1.jpg", "duet-frame-2.jpg", "duet-frame-3.jpg"],
        metrics: [
          ["7,887", "激活量", "activations"],
          ["92.0%", "登录率", "loginRate"],
          ["19.3", "激活成本", "cost"],
          ["34.0%", "次留", "retention"]
        ],
        subtitle: "用视觉钩子留住用户",
        points: [
          { label: "画面素材", text: "选取目标用户偏好的动漫、明星素材，拉高 3 秒留存，助力互动与拉新" },
          { label: "评论文案", text: "进行话题预埋，引导用户关注视频内容，发起讨论" }
        ],
        insight: "选取目标用户偏好的图片作为视频画面元素，可有效提升视频 3 秒留存，强化拉新效果。",
        link: "https://www.kuaishou.com/profile/3xvp4wsdgm9fy7u",
        linkLabel: "查看更多视频"
      },
      {
        id: "official-account",
        title: "回森官号视频",
        type: "官号视频 · AI 视频",
        video: BASE + "video/回森官号视频.mp4",
        cover: FRAMES + "official-account-cover.jpg",
        frames: ["official-account-frame-1.jpg", "official-account-frame-2.jpg"],
        // 官号视频特殊：仅展示两项数据
        metrics: [
          ["10w+", "播放量", "play"],
          ["7,000+", "涨粉", "followers"]
        ],
        specialMetrics: [
          ["10w+", "播放量", "单条官号视频累计播放量"],
          ["7,000+", "涨粉", "该视频带来的新增关注"]
        ],
        noteBox: [
          { t: "小红书官号运营", a: false },
          { t: "4个月", a: true },
          { t: "涨粉", a: false },
          { t: "2W+", a: true }
        ],
        hideInsight: true,
        points: [
          { label: "热点玩法", text: '抓住 "谁敢想" 热点，使用网易云 X Studio 音乐制作软件，生成洛天依音色版本《谁敢想谁敢想》音频' },
          { label: "视觉素材", text: '选用回森吉祥物，借助 AI 视频工具生成动画' },
          { label: "情绪人设", text: '塑造打工人人设，以 "官号再不涨粉就要完蛋" 的示弱口吻，引导关注账号' }
        ],
        insight: "小红书官号运营 4 个月，累计涨粉 2W+。",
        link: "https://xhslink.com/m/7Xiw4wRFXEP",
        linkLabel: "前往回森官号"
      }
    ]
  };

  function formatNumber(v) { return Number(v).toLocaleString("en-US"); }
  function fmt(v) { return typeof v === "number" ? formatNumber(v) : v; }

  /* ---------- 区块1：项目身份卡（竖版翻牌，参照 ReflectiveCard） ---------- */
  function renderProjects() {
    var mount = document.querySelector("[data-internship-projects]");
    if (!mount) return;
    // 标题区“关于实习 / 点击卡片看看”：给其容器 row 打标记，供 CSS 按 1800×466 定位
    var titleRow = mount.previousElementSibling;
    if (titleRow && titleRow.classList && titleRow.querySelector(".section_title")) {
      titleRow.classList.add("ir-projects-title");
    }
    // 标题与身份卡片之间插入空白容器
    if (!mount.previousElementSibling || !mount.previousElementSibling.classList.contains("ir-title-gap")) {
      var gap = document.createElement("div");
      gap.className = "ir-title-gap";
      gap.setAttribute("aria-hidden", "true");
      mount.parentNode.insertBefore(gap, mount);
    }
    mount.className = "ir-projects";
    mount.innerHTML = DATA.projects.map(function (p, idx) {
      return (
        '<article class="ir-project" data-project="' + p.id + '" role="button" tabindex="0" aria-expanded="false" aria-label="查看' + p.name + '核心成果">' +
          '<div class="ir-tilt"><div class="ir-card">' +
            '<div class="ir-card-face ir-card-front">' +
              '<header class="ir-card-header">' +
                '<span class="ir-card-badge">' + p.eyebrow + '</span>' +
                '<span class="ir-card-status"><i></i>' + '0' + (idx + 1) + '</span>' +
              '</header>' +
              '<div class="ir-card-identity">' +
                '<h3 class="ir-card-name">' + p.name + '</h3>' +
                '<p class="ir-card-role">' + p.role + '</p>' +
              '</div>' +
              '<footer class="ir-card-footer">' +
                '<div class="ir-card-id">' +
                  '<span class="ir-card-label">时间</span>' +
                  '<span class="ir-card-time">' + p.time + '</span>' +
                '</div>' +
              '</footer>' +
              '<span class="ir-glare" aria-hidden="true"></span>' +
            '</div>' +
            '<div class="ir-card-face ir-card-back">' +
              '<header class="ir-card-header"><span class="ir-card-badge">CORE OUTCOME</span></header>' +
              '<div class="ir-card-identity">' +
                '<h3 class="ir-card-name">' + p.panelTitle + '</h3>' +
              '</div>' +
              '<div class="ir-card-stats">' +
                p.stats.map(function (s) {
                  return '<div><strong>' + s[0] + '</strong><span>' + s[1] + '</span></div>';
                }).join("") +
              '</div>' +
              '<div class="ir-card-actions">' +
                '<a class="ir-detail-link" href="#' + p.anchor + '">查看详细项目 ↘</a>' +
                '<button class="ir-collapse" type="button" data-collapse="' + p.id + '" aria-label="收起">×</button>' +
              '</div>' +
              '<span class="ir-glare" aria-hidden="true"></span>' +
            '</div>' +
          '</div></div>' +
        '</article>'
      );
    }).join("");

    mount.querySelectorAll(".ir-project").forEach(function (card) {
      card.addEventListener("click", function (e) {
        if (e.target && e.target.closest && (e.target.closest("a.ir-detail-link") || e.target.closest("[data-collapse]"))) return;
        toggleCard(card);
      });
      card.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleCard(card); }
      });
      initTilt(card);
    });
    mount.querySelectorAll("[data-collapse]").forEach(function (btn) {
      btn.addEventListener("click", function () { flipCard(btn.closest(".ir-project"), false); });
    });

    // 入场动画：卡片容器进入视口后延迟 0.3s 触发（淡入上移，第二张错开 0.22s）
    if ("IntersectionObserver" in window) {
      var projectsIO = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            projectsIO.disconnect();
            setTimeout(function () { mount.classList.add("is-in"); }, 300);
          }
        });
      }, { threshold: 0.2 });
      projectsIO.observe(mount);
    } else {
      mount.classList.add("is-in");
    }
  }

  /* 3D 倾斜 + 反光：鼠标移动时卡片向光标倾斜，光斑跟随（还原 FlipCard 的 tilt/glare） */
  function initTilt(card) {
    var tiltEl = card.querySelector(".ir-tilt");
    if (!tiltEl) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var TILT_MAX = 12;
    var glares = card.querySelectorAll(".ir-glare");
    var tx = 0, ty = 0, gtx = 0, gty = 0, raf = null;

    function tick() {
      tx += (gtx - tx) * 0.14;
      ty += (gty - ty) * 0.14;
      if (Math.abs(gtx - tx) < 0.02 && Math.abs(gty - ty) < 0.02) { tx = gtx; ty = gty; }
      tiltEl.style.transform = "rotateX(" + tx.toFixed(3) + "deg) rotateY(" + ty.toFixed(3) + "deg)";
      raf = (tx === gtx && ty === gty) ? null : requestAnimationFrame(tick);
    }
    function run() { if (!raf) raf = requestAnimationFrame(tick); }

    card.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      var py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      gtx = (0.5 - py) * 2 * TILT_MAX;
      gty = (px - 0.5) * 2 * TILT_MAX;
      var band = (((px + py) / 2) * 100).toFixed(2) + "%";
      glares.forEach(function (g) { g.style.setProperty("--ir-band", band); });
      run();
    });

    card.addEventListener("pointerleave", function () {
      gtx = 0; gty = 0;
      run();
    });
  }

  function toggleCard(card) {
    flipCard(card, !card.classList.contains("is-flipped"));
  }

  function flipCard(card, show) {
    if (!card) return;
    card.classList.toggle("is-flipped", show);
    card.setAttribute("aria-expanded", String(show));
  }

  function collapseAllCards() {
    document.querySelectorAll(".ir-project.is-flipped").forEach(function (card) {
      flipCard(card, false);
    });
  }

  /* ---------- 区块2：增长趋势图 + 关键节点 ---------- */
  function renderGrowth() {
    var mount = document.querySelector("[data-internship-growth]");
    if (!mount) return;
    mount.innerHTML =
      '<div class="ir-chart-shell">' +
        '<div class="ir-chart-toolbar">' +
          '<div><strong>回森音乐 · 周拉新趋势</strong><small>连续 4 个月持续增长</small></div>' +
          '<div class="ir-tabs" role="tablist">' +
            '<button class="is-active" data-metric="activations">激活量</button>' +
            '<button data-metric="share">激活占比</button>' +
          '</div>' +
        '</div>' +
        '<div class="ir-chart" data-chart></div>' +
        '<div class="ir-tooltip" data-tooltip></div>' +
        '<p class="ir-chart-note" data-chart-note></p>' +
      '</div>' +
      '<div class="ir-milestones" data-milestones></div>';

    mount.querySelectorAll("[data-metric]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mount.querySelectorAll("[data-metric]").forEach(function (b) { b.classList.toggle("is-active", b === btn); });
        renderChart(btn.dataset.metric);
      });
    });
    renderChart("activations");
    renderMilestones();

    // 图表进入视口时触发曲线入场动画（一次性）
    var chartEl = mount.querySelector("[data-chart]");
    if (chartEl && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting && !chartInView) {
            chartInView = true;
            entry.target.classList.add("is-in");
            io.disconnect();
          }
        });
      }, { threshold: 0.25 });
      io.observe(chartEl);
    } else if (chartEl) {
      chartInView = true;
      chartEl.classList.add("is-in");
    }
  }

  function renderChart(metric) {
    var el = document.querySelector("[data-chart]");
    if (!el) return;
    var note = document.querySelector("[data-chart-note]");
    if (note) {
      note.textContent = metric === "share"
        ? "X轴为周期，Y轴为激活占比；悬停/点击节点查看详情"
        : "X轴为周期，Y轴为激活量；悬停/点击节点查看详情";
    }
    var W = 1000, H = 360, pad = { l: 56, r: 24, t: 24, b: 46 };
    var weeks = DATA.huisenWeeks;
    var vals = weeks.map(function (d) { return metric === "share" ? d.share : d.activations; });
    var max = metric === "share" ? 45 : 60000;
    var x = function (i) { return pad.l + (i / (weeks.length - 1)) * (W - pad.l - pad.r); };
    var y = function (v) { return pad.t + (1 - v / max) * (H - pad.t - pad.b); };
    var hl = DATA.highlightIndices;
    var points = vals.map(function (v, i) { return x(i).toFixed(1) + "," + y(v).toFixed(1); }).join(" ");

    var area = "M" + x(0).toFixed(1) + "," + (H - pad.b) + " " + points + " L" + x(weeks.length - 1).toFixed(1) + "," + (H - pad.b) + " Z";
    var yLabels = [0, 0.25, 0.5, 0.75, 1].map(function (t) {
      var yy = y(max * t);
      var label = metric === "share" ? Math.round(max * t) + "%" : formatNumber(Math.round(max * t));
      return '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + yy + '" y2="' + yy + '"></line>' +
             '<text x="' + (pad.l - 8) + '" y="' + (yy + 4) + '" text-anchor="end">' + label + '</text>';
    }).join("");

    var dots = vals.map(function (v, i) {
      var isHl = hl.indexOf(i) > -1;
      return '<circle class="ir-point' + (isHl ? " is-highlight" : "") + '" tabindex="0" data-point="' + i + '" cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="' + (isHl ? 6 : 3.5) + '"></circle>';
    }).join("");

    var guides = hl.map(function (i) {
      return '<line class="ir-node-guide" x1="' + x(i).toFixed(1) + '" x2="' + x(i).toFixed(1) + '" y1="' + pad.t + '" y2="' + (H - pad.b) + '"></line>';
    }).join("");

    var axisLabels = weeks.map(function (d, i) {
      if (i % 2 !== 0) return "";
      return '<text class="ir-axis-label" x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '">' + d.period.slice(0, 5) + '</text>';
    }).join("");

    el.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + (metric === "share" ? "激活占比" : "激活量") + '趋势图">' +
        '<defs><linearGradient id="irAreaGrad" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="#ff9bb4" stop-opacity="0.28"></stop>' +
          '<stop offset="100%" stop-color="#ff9bb4" stop-opacity="0"></stop>' +
        '</linearGradient></defs>' +
        guides +
        '<g class="ir-gridlines">' + yLabels + '</g>' +
        '<path class="ir-chart-area" d="' + area + '"></path>' +
        '<polyline class="ir-chart-line" points="' + points + '"></polyline>' +
        dots +
        axisLabels +
      '</svg>';

    // 曲线入场动画：设置折线长度与点依次延迟，进入视口后触发绘制
    var line = el.querySelector(".ir-chart-line");
    if (line && line.getTotalLength) {
      line.style.setProperty("--ir-line-len", line.getTotalLength());
    }
    el.querySelectorAll(".ir-point").forEach(function (pt, i) {
      pt.style.animationDelay = Math.round((i / (weeks.length - 1)) * 1600) + "ms";
    });
    el.classList.remove("is-in");
    void el.offsetWidth; // 强制重排以重置动画
    if (chartInView) el.classList.add("is-in");

    el.querySelectorAll("[data-point]").forEach(function (pt) {
      var i = Number(pt.dataset.point);
      pt.addEventListener("mouseenter", function () { tooltipHover = i; refreshTooltip(); syncMilestoneHighlight(); });
      pt.addEventListener("mouseleave", function () { if (tooltipHover === i) tooltipHover = null; refreshTooltip(); syncMilestoneHighlight(); });
      pt.addEventListener("click", function (e) {
        e.stopPropagation();
        tooltipPin = (tooltipPin === i) ? null : i;
        refreshTooltip();
        syncMilestoneHighlight();
        var k = DATA.highlightIndices.indexOf(i);
        if (k !== -1 && tooltipPin === i) scrollToMilestone(k);
      });
      pt.addEventListener("focus", function () { tooltipHover = i; refreshTooltip(); syncMilestoneHighlight(); });
      pt.addEventListener("blur", function () { if (tooltipHover === i) tooltipHover = null; refreshTooltip(); syncMilestoneHighlight(); });
    });
  }

  function refreshTooltip() {
    clearTimeout(tooltipHideTimer);
    var t = document.querySelector("[data-tooltip]");
    var chart = document.querySelector("[data-chart]");
    if (!t || !chart) return;
    var i = tooltipPin !== null ? tooltipPin : tooltipHover;
    if (i === null || !DATA.huisenWeeks[i]) {
      hideTooltip(80); // 延迟隐藏，避免移到相邻节点时闪烁
      return;
    }
    var d = DATA.huisenWeeks[i];
    t.innerHTML =
      "<strong>" + d.period + "</strong>" +
      "<span>激活量：" + formatNumber(d.activations) + " 人</span>" +
      "<span>激活占比：" + d.share + "%</span>" +
      "<span>登录率：" + d.login + "%</span>";
    t.classList.add("is-visible");
    positionTooltip(i, t, chart);
  }

  function hideTooltip(delay) {
    clearTimeout(tooltipHideTimer);
    if (!delay) {
      var t0 = document.querySelector("[data-tooltip]");
      if (t0) t0.classList.remove("is-visible");
      return;
    }
    tooltipHideTimer = setTimeout(function () {
      var t1 = document.querySelector("[data-tooltip]");
      if (t1) t1.classList.remove("is-visible");
    }, delay);
  }

  function positionTooltip(i, t, chart) {
    var pt = chart.querySelector('[data-point="' + i + '"]');
    var shell = chart.closest(".ir-chart-shell");
    if (!pt || !shell) return;
    var rect = pt.getBoundingClientRect();
    var shellRect = shell.getBoundingClientRect();
    var gap = 12;     // 距卡片左右边缘的安全间距
    var offset = 14;  // 与节点中心的水平偏移
    var w = t.offsetWidth || 230;
    var cx = rect.left - shellRect.left + rect.width / 2;
    var tx = cx + offset;                                 // 默认放节点右侧
    if (tx + w > shellRect.width - gap) tx = cx - offset - w; // 右边界溢出 → 翻转到左侧
    if (tx < gap) tx = gap;                               // 左边界兜底
    var ty = rect.top - shellRect.top - 8;                // 节点上方 8px
    t.style.left = tx + "px";
    t.style.top = ty + "px";
  }

  function renderMilestones() {
    var mount = document.querySelector("[data-milestones]");
    if (!mount) return;
    mount.innerHTML = DATA.huisenMilestones.map(function (m, i) {
      return (
        '<article class="ir-milestone" data-milestone="' + i + '">' +
          '<span>' + String(i + 1).padStart(2, "0") + " / " + m[0] + '</span>' +
          '<h3>' + m[1] + '</h3>' +
          '<strong>' + m[2] + '</strong>' +
          '<p>' + m[3] + '</p>' +
        '</article>'
      );
    }).join("");
  }

  // 关键节点悬停/点击 → 高亮对应里程碑卡片（点击固定优先于悬停）
  function syncMilestoneHighlight() {
    var idx = tooltipPin !== null ? tooltipPin : tooltipHover;
    var k = idx !== null ? DATA.highlightIndices.indexOf(idx) : -1;
    document.querySelectorAll(".ir-milestone").forEach(function (card) {
      card.classList.toggle("is-active", k !== -1 && Number(card.dataset.milestone) === k);
    });
  }

  // 点击关键节点且对应卡片不在底部可视区时，仅滚动到卡片出现在视口底部（尽量保留图表在视野内）
  function scrollToMilestone(k) {
    var card = document.querySelectorAll(".ir-milestone")[k];
    if (!card) return;
    var rect = card.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var margin = 40;                                  // 卡片距视口底部的间距
    var dy = rect.bottom - (vh - margin);             // 需要向下滚动的量
    if (dy <= 0) return;                              // 卡片已能在底部看到
    var y = (window.scrollY || 0) + dy;
    if (window.app && window.app.scroll && window.app.scroll.scrollTo) {
      window.app.scroll.scrollTo(y);
    } else {
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  }

  /* ---------- 区块3：视频案例墙 + 弹窗 ---------- */
  function renderCases() {
    var mount = document.querySelector("[data-internship-cases]");
    if (!mount) return;
    // 标题与视频卡片之间插入空白容器
    if (!mount.previousElementSibling || !mount.previousElementSibling.classList.contains("ir-cases-gap")) {
      var casesGap = document.createElement("div");
      casesGap.className = "ir-cases-gap";
      casesGap.setAttribute("aria-hidden", "true");
      mount.parentNode.insertBefore(casesGap, mount);
    }
    mount.className = "ir-cases";
    mount.innerHTML = DATA.videoCases.map(function (c, i) {
      return (
        '<article class="ir-case" data-case="' + c.id + '">' +
          '<div class="ir-flip">' +
            '<div class="ir-face ir-face-front">' +
              '<div class="ir-case-thumb">' +
                '<img src="' + c.cover + '" alt="' + c.title + ' 封面" loading="lazy">' +
                '<span class="ir-play">▶</span>' +
                '<span class="ir-case-label">' + c.type + '</span>' +
                '<span class="ir-case-number">0' + (i + 1) + '</span>' +
              '</div>' +
              '<div class="ir-case-body"><h3>' + c.title + '</h3><small>查看案例洞察 ↗</small></div>' +
            '</div>' +
            '<div class="ir-face ir-face-back">' +
              '<h3>' + c.title + '</h3>' +
              '<p>' + c.insight + '</p>' +
              '<div class="ir-back-metrics">' +
                c.metrics.slice(0, 4).map(function (m) { return '<div><strong>' + m[0] + '</strong><span>' + m[1] + '</span></div>'; }).join("") +
              '</div>' +
              '<span class="ir-detail-link">查看案例 ↘</span>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join("");

    mount.querySelectorAll("[data-case]").forEach(function (card) {
      card.addEventListener("click", function () { openModal(card.dataset.case); });
    });
  }

  function metricHintText(key) { return DATA.metricDefs[key] || key; }

  function openModal(id) {
    var c = DATA.videoCases.filter(function (x) { return x.id === id; })[0];
    var modal = document.querySelector("[data-case-modal]");
    if (!c || !modal) return;

    modal.querySelector("[data-modal-video]").src = c.video;
    var vcProgress = modal.querySelector(".ir-vc-progress");
    if (vcProgress) vcProgress.style.width = "0%";
    var vcTime = modal.querySelector(".ir-vc-time");
    if (vcTime) vcTime.textContent = "0:00 / 0:00";
    modal.querySelector("[data-modal-type]").textContent = c.type;
    modal.querySelector("[data-modal-title]").textContent = c.title;

    // 指标区
    var metricsEl = modal.querySelector("[data-modal-metrics]");
    var metricList = c.specialMetrics || c.metrics;
    var metricsHtml = metricList.map(function (m) {
      var hint = c.specialMetrics ? m[2] : metricHintText(m[2]);
      return '<div><strong>' + m[0] + '</strong><span>' + m[1] + '</span><span class="ir-metric-hint">' + hint + '</span></div>';
    }).join("");
    if (c.noteBox) {
      metricsHtml += '<div class="ir-metric-note">' + c.noteBox.map(function (seg) {
        return seg.a ? '<em>' + seg.t + '</em>' : '<span>' + seg.t + '</span>';
      }).join("") + '</div>';
    }
    metricsEl.innerHTML = metricsHtml;

    // 正文要点（如官号视频的“热点玩法 / 视觉素材 / 情绪人设”）
    var pointsEl = modal.querySelector("[data-modal-points]");
    if (c.points) {
      pointsEl.hidden = false;
      pointsEl.innerHTML = c.points.map(function (p) {
        return '<div class="ir-case-note"><strong>' + p.label + '</strong><span>' + p.text + '</span></div>';
      }).join("");
    } else {
      pointsEl.hidden = true;
      pointsEl.innerHTML = "";
    }

    // 右侧详情：默认 insight 或特殊 explain 布局
    var subtitleEl = modal.querySelector("[data-modal-subtitle]");
    var insightEl = modal.querySelector("[data-modal-insight]");
    var explainEl = modal.querySelector("[data-modal-explain]");
    if (subtitleEl) subtitleEl.hidden = false;
    if (c.explain) {
      if (subtitleEl) subtitleEl.textContent = c.explain.title;
      insightEl.hidden = true;
      explainEl.hidden = false;
      var frameWrap = explainEl.querySelector(".ir-case-frame");
      var notesEl = explainEl.querySelector(".ir-case-notes");
      var designImg = explainEl.querySelector("[data-modal-explain-design]");
      if (c.explain.design) {
        if (frameWrap) frameWrap.hidden = true;
        if (notesEl) notesEl.hidden = true;
        designImg.hidden = false;
        designImg.src = c.explain.design;
      } else {
        if (frameWrap) frameWrap.hidden = false;
        if (notesEl) notesEl.hidden = false;
        designImg.hidden = true;
        explainEl.querySelector("[data-modal-explain-frame]").src = c.explain.frame;
        var dotsEl = explainEl.querySelector("[data-modal-explain-dots]");
        dotsEl.innerHTML = c.explain.items.map(function (it, i) {
          return '<span class="ir-case-dot" style="top:' + it.pct + '%" data-dot-idx="' + i + '"></span>';
        }).join("");
        notesEl.innerHTML = c.explain.items.map(function (it, i) {
          return (
            '<div class="ir-case-row" style="top:' + it.pct + '%">' +
              '<span class="ir-case-line"></span>' +
              '<div class="ir-case-note">' +
                '<strong>' + it.label + '</strong>' +
                '<span>' + it.text + '</span>' +
              '</div>' +
            '</div>'
          );
        }).join("");
      }
    } else if (c.hideInsight) {
      // 官号视频：洞察文案已并入上方数据框，隐藏 Why it works 段落
      if (subtitleEl) subtitleEl.hidden = true;
      insightEl.hidden = true;
      explainEl.hidden = true;
    } else {
      if (subtitleEl) subtitleEl.textContent = c.subtitle || "Why it works";
      explainEl.hidden = true;
      if (c.points) {
        // 有正文要点时，正文段落隐藏，改用要点列表
        insightEl.hidden = true;
      } else {
        insightEl.hidden = false;
        insightEl.textContent = c.insight;
      }
    }

    // 关键帧缩略图（有 explain 设计图的卡片不显示，避免与设计图内容重复）
    var framesEl = modal.querySelector("[data-modal-frames]");
    if (c.explain) {
      framesEl.hidden = true;
      framesEl.innerHTML = "";
    } else {
      framesEl.hidden = false;
      framesEl.innerHTML = c.frames.map(function (f, i) {
        return '<button class="ir-frame" data-frame-src="' + FRAMES + f + '" aria-label="关键帧 ' + (i + 1) + '"><img src="' + FRAMES + f + '" alt="关键帧 ' + (i + 1) + '"><span>0' + (i + 1) + ' / 关键帧</span></button>';
      }).join("");
      framesEl.querySelectorAll(".ir-frame").forEach(function (frame) {
        frame.addEventListener("click", function (e) {
          e.stopPropagation();
          openFrameLightbox(frame.dataset.frameSrc);
        });
      });
    }

    // 跳转按钮（信息流视频 → 快手主页 / 官号视频 → 小红书官号）
    var link = modal.querySelector("[data-modal-link]");
    link.hidden = !c.link;
    if (c.link) {
      link.href = c.link;
      link.textContent = "➔" + (c.linkLabel || "前往回森官号");
    }

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    if (window.app && window.app.scroll && window.app.scroll.stop) window.app.scroll.stop();
  }

  function closeModal() {
    var modal = document.querySelector("[data-case-modal]");
    if (!modal) return;
    var video = modal.querySelector("[data-modal-video]");
    video.pause();
    video.removeAttribute("src");
    video.load();
    modal.hidden = true;
    document.body.style.overflow = "";
    if (window.app && window.app.scroll && window.app.scroll.start) window.app.scroll.start();
    closeFrameLightbox();
  }

  // 关键帧大图层（简化版，点击缩略图看大图）
  function openFrameLightbox(src) {
    closeFrameLightbox();
    var lb = document.createElement("div");
    lb.className = "ir-framebox";
    lb.innerHTML = '<div class="ir-framebox-backdrop"></div><button class="ir-framebox-close" aria-label="关闭">×</button><img src="' + src + '" alt="关键帧大图">';
    lb.querySelector(".ir-framebox-backdrop").addEventListener("click", closeFrameLightbox);
    lb.querySelector(".ir-framebox-close").addEventListener("click", closeFrameLightbox);
    document.body.appendChild(lb);
  }
  function closeFrameLightbox() {
    var lb = document.querySelector(".ir-framebox");
    if (lb) lb.remove();
  }

  /* ---------- 视频弹窗自定义控件：播放/暂停 + 可拖动进度条 + 全屏 ---------- */
  function initVideoControls() {
    var video = document.querySelector("[data-modal-video]");
    var bar = document.querySelector(".ir-video-bar");
    if (!video || !bar) return;
    var playBtn = bar.querySelector(".ir-vc-play");
    var fullBtn = bar.querySelector(".ir-vc-full");
    var timeEl = bar.querySelector(".ir-vc-time");
    var track = bar.querySelector(".ir-vc-track");
    var progress = bar.querySelector(".ir-vc-progress");
    var dragging = false;

    function fmt(t) {
      if (!isFinite(t) || t < 0) t = 0;
      var m = Math.floor(t / 60), s = Math.floor(t % 60);
      return m + ":" + (s < 10 ? "0" : "") + s;
    }
    function sync() {
      if (!dragging) {
        var pct = video.duration ? (video.currentTime / video.duration) * 100 : 0;
        progress.style.width = pct + "%";
      }
      timeEl.textContent = fmt(video.currentTime) + " / " + fmt(video.duration);
    }
    function seekByClientX(clientX) {
      var r = track.getBoundingClientRect();
      if (!r.width) return;
      var ratio = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      if (video.duration) {
        video.currentTime = ratio * video.duration;
        progress.style.width = (ratio * 100) + "%";
        timeEl.textContent = fmt(video.currentTime) + " / " + fmt(video.duration);
      }
    }

    video.addEventListener("timeupdate", sync);
    video.addEventListener("loadedmetadata", sync);
    video.addEventListener("durationchange", sync);
    video.addEventListener("play", function () { playBtn.textContent = "❚❚"; });
    video.addEventListener("pause", function () { playBtn.textContent = "▶"; });
    playBtn.addEventListener("click", function () {
      if (video.paused) {
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      } else {
        video.pause();
      }
    });
    fullBtn.addEventListener("click", function () {
      if (video.requestFullscreen) { video.requestFullscreen(); }
      else if (video.webkitRequestFullscreen) { video.webkitRequestFullscreen(); }
    });
    track.addEventListener("pointerdown", function (e) {
      dragging = true;
      if (track.setPointerCapture) { track.setPointerCapture(e.pointerId); }
      seekByClientX(e.clientX);
    });
    track.addEventListener("pointermove", function (e) {
      if (dragging) { seekByClientX(e.clientX); }
    });
    track.addEventListener("pointerup", function (e) {
      if (dragging) { dragging = false; seekByClientX(e.clientX); }
    });
    track.addEventListener("pointercancel", function () { dragging = false; });
  }

  /* ---------- 全局事件 ---------- */
  function smoothScrollTo(id) {
    var el = document.getElementById(id);
    if (!el) return;
    var rect = el.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    // 居中落点：目标元素垂直居中；元素高于视口时退化为顶部对齐
    var y = rect.top + (window.scrollY || 0) - Math.max(0, (vh - rect.height) / 2);
    if (window.app && window.app.scroll && window.app.scroll.scrollTo) {
      window.app.scroll.scrollTo(y);
    } else {
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  }

  function bindGlobal() {
    var modal = document.querySelector("[data-case-modal]");
    if (modal) {
      modal.querySelectorAll("[data-close-modal]").forEach(function (el) {
        el.addEventListener("click", closeModal);
      });
    }
    document.querySelectorAll("a.ir-detail-link").forEach(function (a) {
      a.addEventListener("click", function (e) {
        var href = a.getAttribute("href");
        if (href && href.charAt(0) === "#") {
          e.preventDefault();
          smoothScrollTo(href.slice(1));
        }
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeModal();
        collapseAllCards();
      }
    });
    document.addEventListener("click", function (e) {
      // 点击节点以外的任意位置：取消固定并隐藏弹窗、清除卡片高亮
      if (e.target && e.target.closest && e.target.closest("[data-point]")) return;
      tooltipPin = null;
      tooltipHover = null;
      refreshTooltip();
      syncMilestoneHighlight();
      // 点击身份卡区域之外：翻回所有卡片
      if (!(e.target && e.target.closest && e.target.closest(".ir-project"))) {
        collapseAllCards();
      }
    });
  }

  /* ---------- 自定义拖拽滚动栏（桌面端，匹配页面调性） ---------- */
  function initScrollbar() {
    var bar = document.createElement('div');
    bar.className = 'ir-scrollbar';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML =
      '<div class="ir-scrollbar_track" data-track></div>' +
      '<div class="ir-scrollbar_thumb" data-thumb></div>';
    document.body.appendChild(bar);

    var track = bar.querySelector('[data-track]');
    var thumb = bar.querySelector('[data-thumb]');

    var trackTop = 0;
    var trackHeight = 0;
    var thumbHeight = 60; // 与 CSS 中 .ir-scrollbar_thumb 高度一致

    function measure() {
      var r = track.getBoundingClientRect();
      trackTop = r.top;
      trackHeight = r.height;
    }

    function scrollTop() {
      return window.scrollY || window.pageYOffset ||
        (document.scrollingElement || document.documentElement).scrollTop || 0;
    }

    function limit() {
      var el = document.scrollingElement || document.documentElement;
      return Math.max(0, el.scrollHeight - window.innerHeight);
    }

    function setScroll(y) {
      var max = limit();
      y = Math.max(0, Math.min(y, max));
      var ctrl = window.app && window.app.scroll;
      if (ctrl && typeof ctrl.scrollTo === 'function') {
        ctrl.scrollTo(y, { immediate: true });
      } else {
        window.scrollTo(0, y);
      }
    }

    function render() {
      var max = limit();
      if (max <= 0) {
        bar.style.display = 'none';
        return;
      }
      bar.style.display = '';
      var travel = Math.max(0, trackHeight - thumbHeight);
      var progress = Math.min(1, Math.max(0, scrollTop() / max));
      thumb.style.top = (trackTop + progress * travel) + 'px';
    }

    // 拖拽滑块
    var dragging = false;
    var startClientY = 0;
    var startScroll = 0;

    thumb.addEventListener('pointerdown', function (e) {
      dragging = true;
      startClientY = e.clientY;
      startScroll = scrollTop();
      thumb.classList.add('is-dragging');
      if (thumb.setPointerCapture) thumb.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var travel = Math.max(0, trackHeight - thumbHeight);
      if (travel <= 0) return;
      var dy = e.clientY - startClientY;
      setScroll(startScroll + (dy / travel) * limit());
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      thumb.classList.remove('is-dragging');
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    // 点击轨道跳转
    track.addEventListener('pointerdown', function (e) {
      var r = track.getBoundingClientRect();
      var travel = Math.max(0, r.height - thumbHeight);
      if (travel <= 0) return;
      var y = e.clientY - r.top;
      var progress = Math.min(1, Math.max(0, (y - thumbHeight / 2) / travel));
      setScroll(progress * limit());
    });

    // 同步：resize 重测几何；rAF 持续更新，跟随 Lenis 平滑滚动与异步渲染的内容高度变化
    measure();
    window.addEventListener('resize', function () {
      measure();
      render();
    });
    (function loop() {
      render();
      window.requestAnimationFrame(loop);
    })();
  }

  /* ---------- 视频弹窗内右侧内容区自定义拖拽滚动栏（桌面端，同主页面样式） ---------- */
  function initModalScrollbar() {
    var card = document.querySelector(".ir-modal-card");
    var copy = document.querySelector(".ir-modal-copy");
    if (!card || !copy) return;

    var bar = document.createElement('div');
    bar.className = 'ir-modal-scrollbar';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML =
      '<div class="ir-modal-scrollbar_track" data-track></div>' +
      '<div class="ir-modal-scrollbar_thumb" data-thumb></div>';
    card.appendChild(bar);

    var track = bar.querySelector('[data-track]');
    var thumb = bar.querySelector('[data-thumb]');
    var trackTop = 0;
    var trackHeight = 0;
    var thumbHeight = 60; // 与 CSS 中 .ir-modal-scrollbar_thumb 高度一致

    function measure() {
      // 相对滚动栏容器定位（offsetParent 即 .ir-modal-scrollbar）
      trackTop = track.offsetTop;
      trackHeight = track.offsetHeight;
    }

    function limit() {
      return Math.max(0, copy.scrollHeight - copy.clientHeight);
    }

    function setScroll(y) {
      y = Math.max(0, Math.min(y, limit()));
      copy.scrollTop = y;
    }

    function render() {
      var max = limit();
      if (max <= 0) {
        bar.style.display = 'none';
        return;
      }
      bar.style.display = '';
      measure();
      var travel = Math.max(0, trackHeight - thumbHeight);
      var progress = Math.min(1, Math.max(0, copy.scrollTop / max));
      thumb.style.top = (trackTop + progress * travel) + 'px';
    }

    // 拖拽滑块
    var dragging = false;
    var startClientY = 0;
    var startScroll = 0;

    thumb.addEventListener('pointerdown', function (e) {
      dragging = true;
      startClientY = e.clientY;
      startScroll = copy.scrollTop;
      thumb.classList.add('is-dragging');
      if (thumb.setPointerCapture) thumb.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var travel = Math.max(0, trackHeight - thumbHeight);
      if (travel <= 0) return;
      var dy = e.clientY - startClientY;
      setScroll(startScroll + (dy / travel) * limit());
    });

    function endDrag() {
      if (!dragging) return;
      dragging = false;
      thumb.classList.remove('is-dragging');
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    // 点击轨道跳转
    track.addEventListener('pointerdown', function (e) {
      var travel = Math.max(0, track.offsetHeight - thumbHeight);
      if (travel <= 0) return;
      var y = e.clientY - track.getBoundingClientRect().top;
      var progress = Math.min(1, Math.max(0, (y - thumbHeight / 2) / travel));
      setScroll(progress * limit());
    });

    // rAF 持续更新，跟随内容高度变化与弹窗开合
    (function loop() {
      render();
      window.requestAnimationFrame(loop);
    })();
  }

  function init() {
    renderProjects();
    renderGrowth();
    renderCases();
    bindGlobal();
    initVideoControls();
    initScrollbar();
    initModalScrollbar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
