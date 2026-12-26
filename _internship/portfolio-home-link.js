(function () {
  'use strict';
  var local = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') && ['8001', '8004'].indexOf(location.port) !== -1;
  var homepage = '/';
  document.querySelectorAll('.header_wrap a.logo').forEach(function (link) {
    link.href = homepage;
    link.removeAttribute('aria-current');
    link.classList.remove('w--current');
  });
})();
