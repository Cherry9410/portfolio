(function () {
  'use strict';
  function target(path) {
    if (path === '/internship' || path === '/internship/') return '/internship/';
    if (path === '/student-work' || path === '/student-work/') return '/student-work/';
    return null;
  }
  window.portfolioHeroNavigate = function (path) { var url = target(path); if (url) location.assign(url); };
  document.querySelectorAll('#sectionHero a.gl_nav_layout').forEach(function (link) {
    var path = link.getAttribute('href'), url = target(path);
    if (url) link.href = url;
    else if (path === '/books') { link.removeAttribute('href'); link.setAttribute('aria-disabled', 'true'); link.setAttribute('aria-label', 'AI项目，页面筹备中'); }
  });
})();
