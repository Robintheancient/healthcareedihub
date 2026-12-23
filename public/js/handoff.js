// Playbooks: copy the blank handoff note. The button appears only where copying works; the text can always be selected.
(function () {
  var btn = document.getElementById('handoff-copy'), text = document.getElementById('handoff-text'), status = document.getElementById('handoff-status');
  if (!btn || !(navigator.clipboard && window.isSecureContext)) return;
  btn.hidden = false;
  btn.addEventListener('click', function () {
    navigator.clipboard.writeText(text.textContent).then(function () {
      status.textContent = 'Copied';
      setTimeout(function () { status.textContent = ''; }, 2500);
    }, function () { status.textContent = 'Copy failed. Select the text instead.'; });
  });
})();
