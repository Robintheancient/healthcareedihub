// Training page: the three buttons under the opening picture. Each one changes the file, who sends it and the question.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var steps = [
    ['834', 'Employer', "Jane's employer sends her enrollment, and the file is accepted. How do you check that her coverage really loaded?"],
    ['837', 'Provider', "Capitol Imaging sends Jane's MRI claim. Which reply tells you whether it made it past the first checks?"],
    ['835', 'Provider', 'The remittance shows $89.92 paid, but only $64.92 reached the bank. Where did the other $25 go?'],
  ];
  var tabs = document.querySelectorAll('.tabs button');
  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () {
      tabs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      $('ta-code').textContent = steps[i][0];
      $('ta-sender').textContent = steps[i][1];
      $('ta-lesson').textContent = steps[i][2];
      $('ta-cross').style.display = i === 0 ? 'none' : '';                                  // an employer's building has no medical cross
      $('ta-route').setAttribute('transform', i === 2 ? 'translate(560 0) scale(-1 1)' : 'translate(0 0)');   // payment flows back
    });
  });
})();
