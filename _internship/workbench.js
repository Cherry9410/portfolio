/* 实习成果页 · 区块5「IP 活动工作台」
   参照 neobrutalism「phone-mockup-feature-grid」布局（三列：左两卡 + 中手机 + 右两卡），
   配色/视觉换成站点一致（深蓝底 + 奶油正文 + 品牌粉强调 + 发丝描边）。
   中间手机屏幕滚动浏览熊出没 H5 长页面：滚轮/拖动/触屏。 */
(function () {
  "use strict";

  var mount = document.querySelector("[data-internship-workbench]");
  if (!mount) return;
  mount.classList.add("ir-workbench");

  var BASE = "../portfolio-materials/二次元——H5页面+原型图/";

  var TAGS = [
    {
      id: 1,
      title: "活动主页",
      text: "把需求变为具体的设计，统筹产品、设计将原型图落地成上线页面",
      detail: "设计“好运转转转”玩法，通过用户自主分享咕卡成品扩大活动声量。"
    },
    {
      id: 2,
      title: "主推玩法",
      text: "以成就、亲密度这类虚拟奖品替代实物奖励，用最低的投入换取用户留存",
      detail: "以成就、亲密度这类虚拟奖品替代实物奖励，用最低的投入换取用户留存。"
    },
    {
      id: 3,
      title: "视频内容",
      text: "话题与活动宣传双线并行，统筹达人与官号两类资源制定传播内容矩阵",
      detail: "话题与活动宣传双线并行，统筹达人与官号两类资源制定传播内容矩阵。"
    },
    {
      id: 4,
      title: "活动复盘",
      text: "对活动运营整体进行复盘，进行渠道归因，凝练可复用的方法论",
      detail: "对活动运营整体进行复盘，进行渠道归因，凝练可复用的方法论。"
    }
  ];

  // 左右各两卡
  var left = [TAGS[0], TAGS[1]];
  var right = [TAGS[2], TAGS[3]];

  function cardHtml(t) {
    return (
      '<article class="ir-wb-card" data-wb-tag="' + t.id + '">' +
        '<h3>' + t.title + '</h3>' +
        '<p>' + t.text + '</p>' +
        '<button class="ir-wb-btn" type="button" data-wb-open="' + t.id + '">查看详情' +
          '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 7h10v10M7 17 17 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' +
      '</article>'
    );
  }

  mount.innerHTML =
    '<header class="ir-wb-header">' +
      '<h2 class="ir-wb-title"><span class="ir-wb-accent">“运营一个活动”</span>我都做了什么</h2>' +
      '<p class="ir-wb-subtitle">活动不只是一个页面，而是连贯的运营脉络，点击标签看看我的执行动作</p>' +
    '</header>' +
    '<div class="ir-wb-grid">' +
      '<div class="ir-wb-col">' + left.map(cardHtml).join("") + '</div>' +
      '<div class="ir-wb-phone">' +
        '<div class="ir-wb-phone-frame">' +
          '<span class="ir-wb-phone-speaker" aria-hidden="true"></span>' +
          '<div class="ir-wb-phone-screen" data-phone-screen data-lenis-prevent tabindex="0" role="region" aria-label="熊出没新春活动页面，可滚动浏览完整页面">' +
            '<img src="' + BASE + '熊出没新春盛典.jpg" alt="熊出没新春盛典 H5 活动页面">' +
          '</div>' +
        '</div>' +
        '<p class="ir-wb-phone-hint">滑动可观看完整页面</p>' +
      '</div>' +
      '<div class="ir-wb-col">' + right.map(cardHtml).join("") + '</div>' +
    '</div>';

  // 弹窗
  var popup = document.createElement("div");
  popup.className = "ir-wb-modal";
  popup.hidden = true;
  popup.innerHTML =
    '<div class="ir-wb-modal-backdrop" data-wb-close></div>' +
    '<div class="ir-wb-modal-card" role="dialog" aria-modal="true">' +
      '<button class="ir-wb-modal-close" type="button" data-wb-close aria-label="关闭">×</button>' +
      '<span class="ir-wb-modal-kicker">IP 活动工作台</span>' +
      '<h3 class="ir-wb-modal-title" data-wb-title></h3>' +
      '<p class="ir-wb-modal-text" data-wb-text></p>' +
    '</div>';
  document.body.appendChild(popup);

  function openPopup(id) {
    var t = TAGS.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    popup.querySelector("[data-wb-title]").textContent = t.title;
    popup.querySelector("[data-wb-text]").textContent = t.detail;
    popup.hidden = false;
    document.body.style.overflow = "hidden";
    if (window.app && window.app.scroll && window.app.scroll.stop) window.app.scroll.stop();
  }
  function closePopup() {
    popup.hidden = true;
    document.body.style.overflow = "";
    if (window.app && window.app.scroll && window.app.scroll.start) window.app.scroll.start();
  }

  mount.querySelectorAll("[data-wb-open]").forEach(function (btn) {
    btn.addEventListener("click", function () { openPopup(Number(btn.dataset.wbOpen)); });
  });
  popup.querySelectorAll("[data-wb-close]").forEach(function (el) {
    el.addEventListener("click", closePopup);
  });

  // 点击手机放大查看 H5 全图（灯箱）
  var lightbox = document.createElement("div");
  lightbox.className = "ir-wb-lightbox";
  lightbox.hidden = true;
  lightbox.innerHTML =
    '<div class="ir-wb-lightbox-backdrop" data-wb-lightbox-close></div>' +
    '<button class="ir-wb-lightbox-close" type="button" data-wb-lightbox-close aria-label="关闭">×</button>' +
    '<div class="ir-wb-lightbox-scroll" data-lenis-prevent>' +
      '<img src="' + BASE + '熊出没新春盛典.jpg" alt="熊出没新春盛典 H5 活动页面全图">' +
    '</div>';
  document.body.appendChild(lightbox);

  function openPhoneLightbox() {
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
    if (window.app && window.app.scroll && window.app.scroll.stop) window.app.scroll.stop();
  }
  function closePhoneLightbox() {
    lightbox.hidden = true;
    document.body.style.overflow = "";
    if (window.app && window.app.scroll && window.app.scroll.start) window.app.scroll.start();
  }
  lightbox.querySelectorAll("[data-wb-lightbox-close]").forEach(function (el) {
    el.addEventListener("click", closePhoneLightbox);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closePhoneLightbox(); closePopup(); }
  });

  // 手机屏幕：滚轮/拖动/触屏滚动浏览 H5 长页面；轻点（无拖动）则放大查看全图
  var screen = mount.querySelector("[data-phone-screen]");
  if (screen) {
    screen.addEventListener("wheel", function (e) {
      e.preventDefault();
      screen.scrollTop += e.deltaY;
    }, { passive: false });

    var pointerDown = false, moved = false, startX = 0, startY = 0, startScroll = 0;
    screen.addEventListener("pointerdown", function (e) {
      pointerDown = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      startScroll = screen.scrollTop;
      screen.classList.add("is-dragging");
      if (screen.setPointerCapture) screen.setPointerCapture(e.pointerId);
    });
    screen.addEventListener("pointermove", function (e) {
      if (!pointerDown) return;
      var dx = e.clientX - startX;
      var dy = e.clientY - startY;
      if (!moved && Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      moved = true;
      screen.scrollTop = startScroll - dy;
    });
    function endPointer() {
      if (!pointerDown) return;
      pointerDown = false;
      screen.classList.remove("is-dragging");
      if (!moved) openPhoneLightbox();
    }
    screen.addEventListener("pointerup", endPointer);
    screen.addEventListener("pointercancel", endPointer);
  }

  // 入场动画：工作台进入视口后触发淡入上移（header / 左列 / 手机 / 右列 依次错开）
  if ("IntersectionObserver" in window) {
    var wbIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          mount.classList.add("is-in");
          wbIO.disconnect();
        }
      });
    });
    wbIO.observe(mount);
  } else {
    mount.classList.add("is-in");
  }
})();
