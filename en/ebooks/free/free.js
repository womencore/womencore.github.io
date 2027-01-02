(function () {
  var $ = function (s) { return document.querySelector(s); }, code = new URLSearchParams(location.search).get('code') || '';
  // 인스타그램·스레드 같은 앱 안의 브라우저는 PDF를 저장하지 못해요. 안드로이드는 열지도 못해서 밖의 브라우저로 보내요.
  var ua = navigator.userAgent, android = /Android/i.test(ua);
  var inApp = /Instagram|Barcelona|Threads|FBAN|FBAV|FB_IAB|KAKAOTALK|NAVER\(|Line\/|Pinterest/i.test(ua) || (android && /; wv\)/.test(ua));
  function showInApp() {
    $('#in-app').hidden = false;
    $('#in-app-how').textContent = android ? 'Tap “Open in my browser”. If nothing happens, copy the link and paste it into Chrome or Samsung Internet.' : 'You can read the books here. To save them, copy the link and paste it into Safari.';
    $('#in-app-ko').textContent = android ? '이 앱 안에서는 파일이 저장되지 않아요. 아래 첫 번째 버튼을 눌러 주세요. 안 열리면 링크를 복사해서 크롬이나 삼성 인터넷에 붙여 넣어 주세요.' : '여기서는 바로 읽을 수만 있어요. 저장하시려면 링크를 복사해서 사파리에 붙여 넣어 주세요.';
    if (android) {
      $('#open-out').href = 'intent://' + location.host + location.pathname + location.search + '#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end';
      $('#open-out').hidden = false;
    }
    $('#copy').onclick = function () {
      var b = this, done = function () { b.textContent = 'Copied'; };
      var old = function () { var i = document.createElement('input'); i.value = location.href; document.body.appendChild(i); i.select(); if (document.execCommand('copy')) done(); i.remove(); };
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, old); else old();
    };
  }
  fetch('/api/gift?c=' + encodeURIComponent(code)).then(function (r) { return r.json(); }).then(function (d) {
    if (!d.books) {
      $('#state').textContent = d.error === 'expired' ? 'This link has expired. Please message me for a new one.' : d.error === 'not found' ? 'This link isn’t complete. Please open the full link from your message.' : 'We couldn’t open your files just now. Please try again in a minute.';
      return;
    }
    $('#state').textContent = inApp ? 'Your books are ready.' : 'Download the PDF and read it on your phone, tablet or computer. On an iPhone, look in the Files app under Downloads.';
    if (inApp) showInApp();
    d.books.forEach(function (b) {
      // 안드로이드 앱 안에서는 눌러도 저장되지 않는데 '받음'으로만 기록돼서 버튼을 숨겨요.
      if (inApp && android) return;
      var add = function (view) {
        var a = document.createElement('a'); a.className = 'btn ' + (view && !inApp ? 'btn-ghost' : 'btn-primary'); a.href = b.url + (view ? '&view=1' : ''); a.textContent = (view ? 'Read ' : 'Download ') + b.title;
        $('#links').appendChild(a);
      };
      if (!inApp) add(false);
      add(true);
    });
    $('#until').textContent = 'You can download until ' + d.until + '.';
    $('#review').href = '../review/?code=' + encodeURIComponent(code);
    $('#ready').hidden = false;
  }).catch(function () { $('#state').textContent = 'We couldn’t open your files just now. Please try again in a minute.'; });
})();
