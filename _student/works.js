/**
 * 学生作品页渲染脚本
 * - 从站点根 /data.json 读取作品数据（来源：portfolio-materials/data.json，改数据后需重新拷贝到站点根）
 * - 渲染：气泡分类菜单 + 按类型分组的作品卡片 + 点击唤起弹窗
 * - 卡片与弹窗沿用初版 portfolio-materials/index.html 的 .card / .modal 样式，主题颜色适配本页
 * 只服务 portfolio-student-work/student-work/ 页面，其他页面不加载。
 */
(function () {
  'use strict';

  var DATA_URL = '/_student/data.json';

  // 板块显示顺序与气泡标签；实习相关的信息流作品留在数据源中，不在学生作品页展示。
  var SECTION_ORDER = [
    { name: '广告&宣传片', label: '广告' },
    { name: '纪录片&专题片', label: '纪录片' },
    { name: '短视频&短剧', label: '短视频' },
    { name: '声音设计&配音', label: '声音设计' },
    { name: 'MV', label: 'MV' }
  ];

  var menuRoot = document.getElementById('worksMenu');
  var groupsRoot = document.getElementById('worksGroups');
  if (!menuRoot || !groupsRoot) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function resolve(path) {
    if (!path) return '';
    try {
      return new URL(path, new URL(DATA_URL, location.href)).href;
    } catch (e) {
      return path;
    }
  }

  function init() {
    fetch(DATA_URL)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(build)
      .catch(function (err) {
        console.error('[works] 加载 data.json 失败：', err);
        menuRoot.innerHTML = '<p style="color:var(--color-surface,#f9fcf4);font-size:1rem;line-height:1.6">作品数据加载失败，请确认 data.json 已部署到站点根目录。</p>';
      });
  }

  function build(data) {
    var byName = {};
    (data.sections || []).forEach(function (s) { byName[s.name] = s; });

    // 按需求顺序取出板块，构建扁平作品列表（全局索引 = 数组下标）
    var works = [];
    var groups = [];
    SECTION_ORDER.forEach(function (o) {
      var section = byName[o.name];
      if (!section) return;
      var items = section.items || [];
      var groupWorks = [];
      items.forEach(function (item) {
        var w = {
          index: works.length,
          item: item,
          label: o.label,
          cover: resolve(item.cover),
          images: (item.images || []).map(function (im) {
            return { local: resolve(im.local), caption: im.caption };
          })
        };
        works.push(w);
        groupWorks.push(w);
      });
      groups.push({ label: o.label, works: groupWorks });
    });

    // 骨架：气泡分类菜单（胶囊导航，常显、无展开按钮）
    var pillsHtml = groups.map(function (g, i) {
      var rot = [-8, 8, -8, 8, -8, 8][i];
      return (
        '<div class="works_pill-col" style="animation-delay:' + (i * 0.1).toFixed(2) + 's">' +
          '<button type="button" class="works_pill-link" data-group="' + esc(g.label) + '" style="--item-rot:' + rot + 'deg">' +
            '<span class="works_pill-label">' + esc(g.label) + '</span>' +
          '</button>' +
        '</div>'
      );
    }).join('');

    menuRoot.innerHTML =
      '<nav class="works_menu" aria-label="作品分类">' +
        '<div class="works_pill-list">' + pillsHtml + '</div>' +
      '</nav>';

    // 气泡弹出：菜单滚动进入视口时，逐个气泡 scale 弹出（配合 CSS 的 .works_pill-list.is-inview）
    var pillList = menuRoot.querySelector('.works_pill-list');
    if (pillList) {
      if ('IntersectionObserver' in window) {
        var pillIO = new IntersectionObserver(function (entries) {
          if (entries.some(function (e) { return e.isIntersecting; })) {
            pillList.classList.add('is-inview');
            pillIO.disconnect();
          }
        }, { threshold: 0.4 });
        pillIO.observe(pillList);
      } else {
        pillList.classList.add('is-inview');
      }
    }

    var groupsEl = groupsRoot;

    // 分组 + 卡片（沿用初版 index.html 的 .grid / .card 结构）
    groups.forEach(function (g) {
      var groupEl = document.createElement('section');
      groupEl.className = 'works_group';
      groupEl.setAttribute('data-group', g.label);

      var cardsHtml = g.works.map(function (w) {
        var it = w.item;
        var tag = it.category ? '<span class="tag">' + esc(it.category) + '</span>' : '';
        var desc = it.description
          ? '<p>' + esc(it.description) + '</p>'
          : '<p class="empty">暂无文字介绍</p>';
        var media = it.has_cover
          ? '<div class="card-media">' +
              '<img src="' + esc(w.cover) + '" alt="' + esc(it.title) + '" loading="lazy"/>' +
              '<span class="lb t"></span><span class="lb b"></span>' +
              '<span class="play"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span>' +
            '</div>'
          : '<div class="card-media nocover"><span class="ph">' + esc(it.title.slice(0, 2)) + '</span></div>';
        return '<article class="card" data-index="' + w.index + '">' +
          media +
          '<div class="card-body"><h4>' + esc(it.title) + '</h4>' + tag + desc + '</div>' +
        '</article>';
      }).join('');

      groupEl.innerHTML =
        '<h3 class="works_group_title">' + esc(g.label) + '</h3>' +
        '<div class="grid">' + cardsHtml + '</div>';

      groupsEl.appendChild(groupEl);
    });

    // 气泡点击 -> 平滑滚动到对应板块
    menuRoot.querySelectorAll('.works_pill-link').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var g = btn.getAttribute('data-group');
        var target = null;
        groupsEl.querySelectorAll('.works_group').forEach(function (el) {
          if (el.getAttribute('data-group') === g) target = el;
        });
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    // 卡片点击 -> 弹窗
    groupsRoot.querySelectorAll('.card').forEach(function (card) {
      card.addEventListener('click', function () {
        var idx = parseInt(card.getAttribute('data-index'), 10);
        openModal(works[idx]);
      });
    });
  }

  // ---- 弹窗（沿用初版 index.html 的 .modal 结构）----
  var modalEl = null;
  var modalCard = null;

  function ensureModal() {
    if (modalEl) return;
    modalEl = document.createElement('div');
    modalEl.className = 'modal';
    modalEl.setAttribute('id', 'worksModal');
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    // 本页启用了 Lenis 平滑滚动，会拦截滚轮事件导致弹窗内无法滚动；
    // data-lenis-prevent 让 Lenis 放行弹窗区域，改用原生 overflow 滚动。
    modalEl.setAttribute('data-lenis-prevent', '');
    modalEl.innerHTML =
      '<button type="button" class="modal-close" data-close="1" aria-label="关闭">✕</button>' +
      '<div class="modal-card" data-modal-card></div>';
    document.body.appendChild(modalEl);
    modalCard = modalEl.querySelector('[data-modal-card]');

    function close() {
      modalEl.classList.remove('open');
      document.body.style.overflow = '';
    }
    modalEl.querySelectorAll('[data-close]').forEach(function (el) {
      el.addEventListener('click', close);
    });
    modalEl.addEventListener('click', function (e) {
      if (e.target === modalEl) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modalEl.classList.contains('open')) close();
    });
  }

  function openModal(w) {
    if (!w) return;
    ensureModal();
    var it = w.item;

    var hero = it.has_cover
      ? '<div class="modal-hero"><img src="' + esc(w.cover) + '" alt="' + esc(it.title) + '"><div class="shade"></div></div>'
      : '<div class="modal-hero nocover"><span class="ph">' + esc(it.title.slice(0, 3)) + '</span></div>';

    var chips = [];
    if (it.category) chips.push('<span class="chip">' + esc(it.category) + '</span>');
    // 时间码已在封面/详情大图角标展示，详情 meta 中不再重复显示时间 chip

    var body = '<h3>' + esc(it.title) + '</h3><div class="modal-meta">' + chips.join('') + '</div>';
    if (it.description) body += '<div class="desc">' + esc(it.description) + '</div>';
    if (it.link) body += '<a class="watch" href="' + esc(it.link) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>观看完整视频</a>';

    var extraEmbeds = (it.embeds || []).filter(function (u) { return u && u !== it.link; });
    if (extraEmbeds.length) {
      body += '<h5>相关案例链接</h5>' + extraEmbeds.map(function (u) {
        return '<div class="txt"><a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u) + '</a></div>';
      }).join('');
    }
    if (it.highlights) body += '<h5>视频亮点</h5><div class="txt">' + esc(it.highlights) + '</div>';
    if (it.background) body += '<h5>创作背景</h5><div class="txt">' + esc(it.background) + '</div>';
    if (it.shooting && it.shooting.length) {
      body += '<h5>视频具体拍摄</h5><ul class="shot">' + it.shooting.map(function (s) {
        return '<li>' + esc(s) + '</li>';
      }).join('') + '</ul>';
    }
    if (it.extra_lines && it.extra_lines.length) {
      var clean = it.extra_lines.filter(function (t) { return !/(爆款视频案例|信息流案例)/.test(t) || t.length > 20; });
      if (clean.length) body += '<h5>补充说明</h5>' + clean.map(function (t) {
        return '<div class="txt">' + esc(t) + '</div>';
      }).join('');
    }
    if (w.images && w.images.length) {
      body += '<h5>作品画面</h5><div class="m-images">' + w.images.map(function (im) {
        return '<img src="' + esc(im.local) + '" alt="' + esc(it.title) + '" loading="lazy">';
      }).join('') + '</div>';
    }
    if (it.pdfs && it.pdfs.length) {
      body += '<h5>相关文档</h5>' + it.pdfs.map(function (p) {
        return '<div class="pdf-note">📄 <b>' + esc(p.name || '') + '</b>（需登录 Notion 下载）</div>';
      }).join('');
    }

    modalCard.innerHTML = hero + '<div class="modal-body">' + body + '</div>';
    modalEl.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  // ---- Slogan 关键词高亮：把「编导 / 拍摄 / 剪辑」三词标成品牌粉 #ff9bb4 ----
  // 该 h2 带 data-module="split"，加载后 GSAP SplitText 会重写其文本节点，
  // 所以用 MutationObserver 在分割完成后（以及响应式断点重分割时）重新上色。
  var SLOGAN_HIGHLIGHT = ['编导', '拍摄', '剪辑'];

  function colorizeSlogan() {
    var el = document.querySelector('.statement');
    if (!el) return;
    var nodes = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) nodes.push(node);
    nodes.forEach(function (node) {
      var parent = node.parentElement;
      if (parent && (parent.classList.contains('u-sr-only') || parent.classList.contains('works-accent'))) return;
      var text = node.nodeValue;
      if (!SLOGAN_HIGHLIGHT.some(function (w) { return text.indexOf(w) !== -1; })) return;
      var frag = document.createDocumentFragment();
      var re = /(编导|拍摄|剪辑)/g;
      var last = 0;
      var m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var span = document.createElement('span');
        span.className = 'works-accent';
        span.textContent = m[0];
        frag.appendChild(span);
        last = m.index + m[0].length;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  colorizeSlogan();
  var sloganEl = document.querySelector('.statement');
  if (sloganEl) {
    new MutationObserver(colorizeSlogan).observe(sloganEl, { childList: true, subtree: true });
  }

  init();

  // ---- 自定义拖拽滚动栏（桌面端，匹配页面调性）----
  // 读取用原生 window.scrollY（Lenis 为 window 模式，滚动值一致）；
  // 写入优先走 Lenis 的 scrollTo({immediate:true})，避免与平滑滚动动画互相打架。
  function initScrollbar() {
    var bar = document.createElement('div');
    bar.className = 'works_scrollbar';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML =
      '<div class="works_scrollbar_track" data-track></div>' +
      '<div class="works_scrollbar_thumb" data-thumb></div>';
    document.body.appendChild(bar);

    var track = bar.querySelector('[data-track]');
    var thumb = bar.querySelector('[data-thumb]');

    var trackTop = 0;
    var trackHeight = 0;
    var thumbHeight = 60; // 与 CSS 中 .works_scrollbar_thumb 高度一致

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
  initScrollbar();
})();
