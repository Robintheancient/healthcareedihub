// Swap the poster for the YouTube (nocookie) player only after the reader clicks.
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('.video-frame[data-yt-src] .video-poster');
  if (!a) return;
  e.preventDefault();
  var box = a.parentElement;
  var f = document.createElement('iframe');
  f.src = box.getAttribute('data-yt-src');
  f.title = box.getAttribute('data-yt-title') || 'YouTube video';
  f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  f.allowFullscreen = true;
  f.referrerPolicy = 'strict-origin-when-cross-origin';
  box.replaceChildren(f);
  f.focus();
});
