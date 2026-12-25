// Google Analytics 4, loaded from a first-party file so the CSP needs no 'unsafe-inline'.
// Skipped when the visitor opted out on /privacy/ or sends Global Privacy Control.
(function () {
  var me = document.currentScript;
  var id = me && me.getAttribute('data-ga-id');
  if (!id) return;
  function optedOut() { try { return localStorage.getItem('ga-optout') === '1'; } catch (e) { return false; } }
  if (optedOut() || navigator.globalPrivacyControl === true) { window['ga-disable-' + id] = true; return; }
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
  document.head.appendChild(s);

  // Count clicks on links to the two EDI file tools. Those pages never load this file, so the count ends at the click.
  // One event name per tool, so the totals show in the Analytics Events report with no setup.
  function count(e) {
    if (e.type === 'auxclick' && e.button !== 1) return; // auxclick: the middle button opens a new tab
    var a = e.target.closest && e.target.closest('a[href]');
    var tool = a && a.origin === location.origin && a.pathname.match(/\/free\/edi-file-(checker|compare)\/$/);
    if (tool && !optedOut()) window.gtag('event', 'open_file_' + tool[1]);
  }
  document.addEventListener('click', count);
  document.addEventListener('auxclick', count);

  // Count forms that were sent (contact.js says when). The event carries a name only, never anything from the form.
  document.addEventListener('form-sent', function () {
    if (!optedOut()) window.gtag('event', /\/corporate-training\//.test(location.pathname) ? 'send_training_inquiry' : 'send_contact_form');
  });
})();
