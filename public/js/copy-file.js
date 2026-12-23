// Copy buttons: <button data-copy="id of the text">. They appear only where copying works; the text can always be selected.
(function () {
  if (!(navigator.clipboard && window.isSecureContext)) return;
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
    var text = document.getElementById(btn.getAttribute('data-copy')), status = btn.parentNode.querySelector('[role="status"]');
    btn.hidden = false;
    btn.addEventListener('click', function () {
      navigator.clipboard.writeText(text.textContent).then(function () {
        status.textContent = 'Copied';
        setTimeout(function () { status.textContent = ''; }, 2500);
      }, function () { status.textContent = 'Copy failed. Select the text instead.'; });
    });
  });
})();
