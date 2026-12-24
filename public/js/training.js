// Training page: on phones, start with the long lists folded. Without JavaScript they simply stay open.
if (window.matchMedia('(max-width: 760px)').matches) {
  document.querySelectorAll('details[data-fold]').forEach(function (d) { d.open = false; });
}
