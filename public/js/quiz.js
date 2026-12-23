// Quiz: instant feedback per question and a running score. Without JavaScript,
// each question keeps its "Show answer" box instead.
(function () {
  var form = document.getElementById('quiz');
  if (!form) return;
  form.classList.add('js');
  var qs = Array.prototype.slice.call(form.querySelectorAll('.quiz-q'));
  var score = document.getElementById('quiz-score');
  var reset = document.getElementById('quiz-reset');
  var L = ['A', 'B', 'C', 'D'];
  function update() {
    var done = qs.filter(function (q) { return q.classList.contains('answered'); });
    var right = done.filter(function (q) { return q.classList.contains('right'); }).length;
    if (!done.length) { score.hidden = true; reset.hidden = true; return; }
    score.hidden = false; reset.hidden = false;
    score.textContent = done.length === qs.length
      ? 'You scored ' + right + ' out of ' + qs.length + '.' + (right === qs.length ? ' Perfect.' : right >= qs.length * 0.9 ? ' Nearly there.' : right >= qs.length * 0.6 ? ' Good work. The links in each answer cover the rest.' : ' Follow the links in each answer to brush up.')
      : right + ' right so far, ' + (qs.length - done.length) + ' to go.';
  }
  qs.forEach(function (q) {
    var ans = Number(q.getAttribute('data-answer'));
    var fb = q.querySelector('.quiz-feedback');
    var tpl = q.querySelector('template.quiz-explain');
    q.addEventListener('change', function (e) {
      if (q.classList.contains('answered') || !e.target.matches('input[type=radio]')) return;
      var pick = Number(e.target.value);
      var ok = pick === ans;
      q.classList.add('answered', ok ? 'right' : 'wrong');
      q.querySelectorAll('input').forEach(function (i) {
        i.disabled = true;
        var li = i.closest('li');
        if (Number(i.value) === ans) li.classList.add('is-answer');
        if (i === e.target && !ok) li.classList.add('is-wrong');
      });
      fb.innerHTML = '';
      var b = document.createElement('b');
      b.textContent = ok ? 'Correct. ' : 'Not quite. The answer is ' + L[ans] + '. ';
      fb.appendChild(b);
      fb.appendChild(tpl.content.cloneNode(true));
      fb.hidden = false;
      update();
    });
  });
  form.addEventListener('reset', function () {
    setTimeout(function () {
      qs.forEach(function (q) {
        q.classList.remove('answered', 'right', 'wrong');
        q.querySelectorAll('li').forEach(function (li) { li.classList.remove('is-answer', 'is-wrong'); });
        q.querySelectorAll('input').forEach(function (i) { i.disabled = false; });
        var fb = q.querySelector('.quiz-feedback'); fb.hidden = true; fb.innerHTML = '';
      });
      update();
      qs[0].scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  });
})();
