// Training page: the three buttons under the opening picture. Each one changes the file, who sends it and the question.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var tabs = document.querySelectorAll('.tabs button');
  var lessons = document.querySelectorAll('.lesson');
  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () {
      tabs.forEach(function (x, n) { x.setAttribute('aria-pressed', String(x === b)); lessons[n].hidden = n !== i; });
      $('ta-code').textContent = b.dataset.code;
      $('ta-sender').textContent = b.dataset.sender;
      $('ta-cross').style.display = i === 0 ? 'none' : '';                                  // an employer's building has no medical cross
      $('ta-route').setAttribute('transform', i === 2 ? 'translate(560 0) scale(-1 1)' : 'translate(0 0)');   // payment flows back
    });
  });
})();
