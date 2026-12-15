// Share bar: reveals Copy link (clipboard API) and the phone share sheet (navigator.share,
// touch screens only), and sends a GA4 "share" event when analytics is on.
(function () {
  var bars = document.querySelectorAll('.share-bar');
  if (!bars.length) return;
  var canCopy = !!(navigator.clipboard && window.isSecureContext);
  var canNative = typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;
  function track(method, path) {
    if (typeof window.gtag === 'function') window.gtag('event', 'share', { method: method, content_type: 'article', item_id: path });
  }
  bars.forEach(function (bar) {
    var url = bar.getAttribute('data-share-url');
    var title = bar.getAttribute('data-share-title');
    var path = bar.getAttribute('data-share-path');
    var status = bar.querySelector('.share-status');
    var copyLi = bar.querySelector('[data-share-copy]');
    var nativeLi = bar.querySelector('[data-share-native]');
    if (canCopy && copyLi) copyLi.hidden = false;
    if (canNative && nativeLi) nativeLi.hidden = false;
    bar.addEventListener('click', function (e) {
      var el = e.target.closest('[data-share]');
      if (!el) return;
      var m = el.getAttribute('data-share');
      if (m === 'copy') {
        navigator.clipboard.writeText(url).then(function () {
          status.textContent = 'Link copied';
          setTimeout(function () { status.textContent = ''; }, 2500);
          track('copy_link', path);
        }, function () { status.textContent = 'Copy failed. Copy the address bar instead.'; });
      } else if (m === 'native') {
        navigator.share({ title: title, url: url }).then(function () { track('share_sheet', path); }, function () {});
      } else {
        track(m, path);
      }
    });
  });
})();
