// /research/data/improper-medicare-payments/: year slider. Figures come from the page's JSON block.
(function () {
  var src = document.getElementById('imp-data');
  if (!src) return;
  var R = JSON.parse(src.textContent).rows, root = document.getElementById('imp');
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); };
  var cols = all('.sc'), list = all('.pay-list li'), slider = $('imp-year'), i = R.length - 1;
  var most = Math.max.apply(null, R.map(function (r) { return Math.max.apply(null, r.parts); }));
  function show(n) {
    cols[i].classList.remove('on');
    i = n;
    cols[i].classList.add('on');
    var r = R[i];
    list.forEach(function (li, k) {
      li.children[1].style.width = (100 * r.parts[k] / most).toFixed(1) + '%';
      li.children[2].textContent = r.parts[k].toFixed(1) + '%';
    });
    $('imp-y').textContent = r.year;
    $('imp-r').textContent = r.rate.toFixed(2) + '%';
    $('imp-a').textContent = '$' + r.amount.toFixed(1) + ' billion of $' + r.paid.toFixed(1) + ' billion paid';
    slider.value = r.year;
    slider.setAttribute('aria-valuetext', r.year + ': ' + r.rate.toFixed(2) + '%');
  }
  cols.forEach(function (c, n) {
    c.addEventListener('mouseenter', function () { show(n); });
    c.addEventListener('click', function () { show(n); });
  });
  slider.addEventListener('input', function () { show(Number(slider.value) - R[0].year); });
  root.querySelector('.slide').hidden = false;
  root.classList.add('js');
  show(i);
})();
