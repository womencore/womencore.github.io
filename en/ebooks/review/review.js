(function () {
  var f = document.getElementById('review'), msg = f.querySelector('.msg'), q = new URLSearchParams(location.search);
  var order = document.getElementById('by-order'), code = document.getElementById('by-code');
  function mode(free) {
    order.hidden = free; code.hidden = !free;
    f.orderId.required = f.email.required = !free; f.code.required = free;
  }
  document.getElementById('to-code').onclick = function () { mode(true); f.code.focus(); };
  document.getElementById('to-order').onclick = function () { mode(false); f.orderId.focus(); };
  f.code.value = q.get('code') || ''; f.orderId.value = q.get('order') || '';
  mode(!!f.code.value);
  // 무료 전자책 링크 코드에는 책 이름이 들어 있어서 다시 묻지 않아요.
  function which() { document.getElementById('which').hidden = /^\s*gift-/i.test(f.code.value); }
  f.code.addEventListener('input', which); which();
  var ERR = {
    'not found': 'We couldn’t match that. Check your order number and PayPal email, or your review code.',
    already: 'We already have a review for this order or code. Thank you!',
    input: 'Please check each field. Reviews need at least 10 characters.'
  };
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var free = !code.hidden, b = f.querySelector('.btn-primary');
    b.disabled = true; msg.textContent = 'Sending…';
    fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      rating: Number(f.rating.value), text: f.text.value, name: f.elements.name.value, agree: f.agree.checked,
      orderId: free ? '' : f.orderId.value, email: free ? '' : f.email.value, code: free ? f.code.value : '', book: f.book.value
    }) }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (d) {
      if (!d.ok) { msg.textContent = ERR[d.error] || 'We couldn’t send your review just now. Please try again in a minute.'; return; }
      f.hidden = true; var t = document.getElementById('thanks'); t.hidden = false; t.focus();
    }).catch(function () { msg.textContent = 'We couldn’t send your review just now. Please try again in a minute.'; })
      .then(function () { b.disabled = false; });
  });
})();
