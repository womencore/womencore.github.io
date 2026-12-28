(function () {
  var $ = function (s) { return document.querySelector(s); };
  var msg = $('#pay-msg');
  var CONTACT = 'Please email us: apsnd11@gmail.com';

  function api(path, body) {
    return fetch('/api/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d.ok = r.ok; return d; }); });
  }

  function fillLinks(box, links) {
    box.textContent = '';
    links.forEach(function (l) {
      var a = document.createElement('a');
      a.className = 'btn btn-primary'; a.href = l.url; a.textContent = 'Download ' + l.title;
      box.appendChild(a);
    });
  }

  function done(d) {
    fillLinks($('#links'), d.links);
    $('#order-no').textContent = d.orderId;
    $('#review-link').href = 'review/?order=' + encodeURIComponent(d.orderId);
    $('#pay').hidden = true; $('#done').hidden = false;
    $('#checkout').scrollIntoView(); $('#done').focus({ preventScroll: true });
  }

  // 자가 체크에서 ?buy=six-weeks 처럼 오면 그 책을 미리 골라 둬요.
  var want = new URLSearchParams(location.search).get('buy');
  document.querySelectorAll('input[name=sku]').forEach(function (r) { if (r.value === want) r.checked = true; });

  document.querySelectorAll('[data-buy]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (typeof window.gtag === 'function') window.gtag('event', 'ebook_buy_click', { sku: b.dataset.buy });
      $('#done').hidden = true; $('#pay').hidden = false;
      var radio = $('input[name=sku][value=' + b.dataset.buy + ']');
      radio.checked = true;
      $('#checkout').scrollIntoView({ behavior: 'smooth' });
      radio.focus({ preventScroll: true });
    });
  });

  $('#recover').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, out = f.querySelector('.msg');
    out.textContent = 'Looking for your order…';
    api('recover', { orderId: f.orderId.value, email: f.email.value }).then(function (d) {
      if (d.links) { out.textContent = ''; done(d); }
      else out.textContent = d.error === 'not found' ? 'We couldn’t find that order. Check the order number and use the email on your PayPal payment.' : 'We couldn’t check your order just now. Try again in a minute.';
    }).catch(function () { out.textContent = 'We couldn’t check your order just now. Try again in a minute.'; });
  });

  // 승인된 후기가 있을 때만 보여요.
  api('reviews').then(function (d) {
    if (!d.ok || !d.reviews || !d.reviews.length) return;
    d.reviews.forEach(function (r) {
      var c = document.createElement('article'); c.className = 'review-card';
      [['b', r.name + ' · ' + r.rating + ' out of 5'], ['small', r.book + ' · ' + (r.free ? 'Received a free copy' : 'Verified purchase') + ' · ' + r.date], ['p', r.text]].forEach(function (x) {
        var e = document.createElement(x[0]); e.textContent = x[1]; c.appendChild(e);
      });
      $('#review-list').appendChild(c);
    });
    $('#reviews').hidden = false;
  }).catch(function () {});

  function buttons() {
    msg.textContent = '';
    window.paypal.Buttons({
      style: { shape: 'pill', label: 'pay' },
      createOrder: function () {
        msg.textContent = '';
        return api('order', { sku: $('input[name=sku]:checked').value }).then(function (d) {
          if (!d.id) throw new Error('order');
          return d.id;
        });
      },
      onApprove: function (data, actions) {
        msg.textContent = 'Confirming your payment. Please keep this page open…';
        return api('capture', { orderId: data.orderID }).then(function (d) {
          if (d.error === 'declined') { msg.textContent = 'That payment method was declined. Please choose another one.'; return actions.restart(); }
          if (d.state === 'paid') { msg.textContent = ''; return done(d); }
          if (d.state === 'pending') { msg.textContent = 'PayPal is still reviewing your payment. Once it clears, use “Already bought?” below with order number ' + data.orderID + '.'; return; }
          throw new Error('capture');
        }).catch(function () {
          msg.textContent = 'We couldn’t confirm the payment. Please don’t pay again. Use “Already bought?” below with order number ' + data.orderID + ', or message us. ' + CONTACT;
        });
      },
      onCancel: function () { msg.textContent = 'Payment cancelled. You haven’t been charged.'; },
      onError: function () { if (!msg.textContent) msg.textContent = 'The payment didn’t start, so you haven’t been charged. Please try again.'; }
    }).render('#paypal-buttons');
  }

  api('config').then(function (c) {
    if (!c.ok) throw new Error('config');
    document.querySelectorAll('[data-price]').forEach(function (el) { el.textContent = String(c.prices[el.dataset.price]).replace(/\.00$/, ''); });
    $('#test-bar').hidden = c.live;
    if (!c.clientId) { msg.textContent = 'Checkout opens soon.'; return; }
    load(c, true);
  }).catch(function () { msg.textContent = 'Checkout isn’t available right now. Please try again later.'; });

  // 페이팔 화면이 한 번에 안 불러와질 때가 있어서 한 번 더 시도해요.
  function load(c, retry) {
    var s = document.createElement('script');
    s.src = 'https://www.paypal.com/sdk/js?client-id=' + encodeURIComponent(c.clientId) + '&currency=' + c.currency + '&intent=capture&components=buttons&locale=en_US';
    s.onload = buttons;
    s.onerror = function () { if (retry) return setTimeout(function () { load(c, false); }, 1500); msg.textContent = 'Payment options didn’t load. Refresh the page, or turn off your ad blocker.'; };
    document.head.appendChild(s);
  }
})();
