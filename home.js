/**
 * 首页（殷唯荣）脚本
 * - 自定义拖拽滚动栏（从 works.js 抽取）
 *
 * 经历时间轴已改为整包迁移：timeline-engine.js（daddyyankee 整包）
 * + timeline-bootstrap.js（作用域初始化），此处不再重复实现。
 */
(function () {
  'use strict';

  /* ============================================================
     自定义拖拽滚动栏（从 works.js 抽取）
     ============================================================ */
  function initScrollbar() {
    var bar = document.createElement('div');
    bar.className = 'works_scrollbar';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<div class="works_scrollbar_track" data-track></div><div class="works_scrollbar_thumb" data-thumb></div>';
    document.body.appendChild(bar);
    var track = bar.querySelector('[data-track]');
    var thumb = bar.querySelector('[data-thumb]');
    var trackTop = 0, trackHeight = 0, thumbHeight = 60;
    function measure() { var r = track.getBoundingClientRect(); trackTop = r.top; trackHeight = r.height; }
    function scrollTop() { return window.scrollY || window.pageYOffset || (document.scrollingElement || document.documentElement).scrollTop || 0; }
    function limit() { var el = document.scrollingElement || document.documentElement; return Math.max(0, el.scrollHeight - window.innerHeight); }
    function setScroll(y) { var max = limit(); y = Math.min(max, Math.max(0, y)); var ctrl = window.app && window.app.scroll; if (ctrl && typeof ctrl.scrollTo === 'function') ctrl.scrollTo(y, { immediate: true }); else window.scrollTo(0, y); }
    function render() { var max = limit(); if (max <= 0) { bar.style.display = 'none'; return; } bar.style.display = ''; var travel = Math.max(0, trackHeight - thumbHeight); var progress = Math.min(1, Math.max(0, scrollTop() / max)); thumb.style.top = (trackTop + progress * travel) + 'px'; }
    var dragging = false, startClientY = 0, startScroll = 0;
    thumb.addEventListener('pointerdown', function (e) { dragging = true; startClientY = e.clientY; startScroll = scrollTop(); thumb.classList.add('is-dragging'); if (thumb.setPointerCapture) thumb.setPointerCapture(e.pointerId); e.preventDefault(); });
    window.addEventListener('pointermove', function (e) { if (!dragging) return; var travel = Math.max(0, trackHeight - thumbHeight); if (travel <= 0) return; setScroll(startScroll + ((e.clientY - startClientY) / travel) * limit()); });
    function endDrag() { if (dragging) { dragging = false; thumb.classList.remove('is-dragging'); } }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    track.addEventListener('pointerdown', function (e) { var r = track.getBoundingClientRect(); var travel = Math.max(0, r.height - thumbHeight); if (travel <= 0) return; var y = e.clientY - r.top; setScroll(Math.min(1, Math.max(0, (y - thumbHeight / 2) / travel)) * limit()); });
    measure();
    window.addEventListener('resize', function () { measure(); render(); });
    (function loop() { render(); window.requestAnimationFrame(loop); })();
  }

  /* ============================================================
     启动
     ============================================================ */
  function boot() {
    initScrollbar();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
