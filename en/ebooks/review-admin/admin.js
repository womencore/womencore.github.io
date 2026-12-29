(function () {
  var $ = function (s) { return document.querySelector(s); }, state = $('#state'), key = '';
  // 열쇠는 주소의 # 뒤에 있어서 서버 기록에 남지 않아요. 이 기기에만 기억해 둬요.
  try { key = localStorage.getItem('wc-review-key') || ''; } catch (e) {}
  if (location.hash.length > 1) {
    key = location.hash.slice(1);
    try { localStorage.setItem('wc-review-key', key); } catch (e) {}
    history.replaceState(null, '', location.pathname);
  }
  function api(body) {
    return fetch('/api/reviews-admin', { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error); return d; }); });
  }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function bad(e) { state.textContent = e.message === 'denied' ? '열쇠가 맞지 않아요. 받으신 관리 링크로 다시 열어 주세요.' : '지금은 처리하지 못했어요. 잠시 뒤 다시 해 주세요.'; }
  var NAMES = { pending: '승인 대기', approved: '공개 중', hidden: '숨김' };
  function load() {
    return api().then(function (d) {
      $('#panel').hidden = false;
      state.textContent = '승인을 기다리는 후기 ' + d.reviews.filter(function (r) { return r.status === 'pending'; }).length + '개';
      var box = $('#list'); box.textContent = '';
      if (!d.reviews.length) box.appendChild(el('p', '아직 받은 후기가 없어요.'));
      d.reviews.forEach(function (r) {
        var c = el('article', '', 'review-card');
        c.appendChild(el('b', NAMES[r.status] + ' · ' + r.rating + '점 · ' + r.name));
        c.appendChild(el('small', r.at.slice(0, 10) + ' · ' + r.book + (r.free ? ' · 무료로 받음' : ' · 구매 확인됨') + (r.test ? ' · 테스트 주문' : '')));
        var t = el('p', r.text); t.lang = 'en'; c.appendChild(t);
        var row = el('div', '', 'btn-row');
        [['approve', '승인해서 공개', r.status !== 'approved'], ['hide', '숨기기', r.status !== 'hidden'], ['delete', '삭제', true]].forEach(function (a) {
          if (!a[2]) return;
          var b = el('button', a[1], 'btn ' + (a[0] === 'approve' ? 'btn-primary' : 'btn-ghost')), sure = a[0] !== 'delete';
          b.onclick = function () {
            if (!sure) { sure = true; b.textContent = '한 번 더 누르면 영구 삭제'; return; }
            b.disabled = true; api({ action: a[0], id: r.id }).then(load).catch(function (e) { b.disabled = false; bad(e); });
          };
          row.appendChild(b);
        });
        c.appendChild(row); box.appendChild(c);
      });
    }).catch(bad);
  }
  $('#make').onclick = function () {
    var pick = $('#sku'), label = pick.options[pick.selectedIndex].text;
    api({ action: 'gift', sku: pick.value }).then(function (d) {
      var i = el('input'); i.readOnly = true; i.value = 'https://womencore-shop.vercel.app/en/ebooks/free/?code=' + d.code; i.setAttribute('aria-label', '무료 전자책 링크: ' + label);
      var b = el('button', '복사', 'btn btn-ghost'), row = el('div', '', 'code-row');
      b.onclick = function () { i.select(); navigator.clipboard.writeText(i.value).then(function () { b.textContent = '복사했어요'; }).catch(function () {}); };
      row.appendChild(i); row.appendChild(b); $('#codes').prepend(row); $('#codes').prepend(el('small', label));
    }).catch(bad);
  };
  load();
})();
