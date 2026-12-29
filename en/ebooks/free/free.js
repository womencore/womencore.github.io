(function () {
  var $ = function (s) { return document.querySelector(s); }, code = new URLSearchParams(location.search).get('code') || '';
  fetch('/api/gift?c=' + encodeURIComponent(code)).then(function (r) { return r.json(); }).then(function (d) {
    if (!d.books) {
      $('#state').textContent = d.error === 'expired' ? 'This link has expired. Please message me for a new one.' : d.error === 'not found' ? 'This link isn’t complete. Please open the full link from your message.' : 'We couldn’t open your files just now. Please try again in a minute.';
      return;
    }
    $('#state').textContent = 'Download the PDF and read it on your phone, tablet or computer.';
    d.books.forEach(function (b) {
      var a = document.createElement('a'); a.className = 'btn btn-primary'; a.href = b.url; a.textContent = 'Download ' + b.title;
      $('#links').appendChild(a);
    });
    $('#until').textContent = 'You can download until ' + d.until + '.';
    $('#review').href = '../review/?code=' + encodeURIComponent(code);
    $('#ready').hidden = false;
  }).catch(function () { $('#state').textContent = 'We couldn’t open your files just now. Please try again in a minute.'; });
})();
