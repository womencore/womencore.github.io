/* 영문 홈페이지 전용 자가 체크: 배 타입 5가지 (전자책 Three Kids and a Flat Belly 2-1 기준). 한국어 자가진단은 assets/site.js 그대로예요. */
(function () {
  var box = document.getElementById('type-quiz');
  if (!box) return;
  var data = JSON.parse(document.getElementById('type-quiz-text').textContent);
  var $ = function (s) { return box.querySelector(s); };
  var ask = $('.quiz-ask'), res = $('.quiz-result'), i, picks;

  function track(name) { if (typeof window.gtag === 'function') window.gtag('event', name); }

  // 안전 답변이 먼저, 그다음 가장 많이 고른 타입. 2개 미만이면 타입을 정하지 않아요.
  function score(list) {
    var n = {}, last = list[list.length - 1];
    if (data.special[last]) return { special: last };
    list.forEach(function (k) { if (data.types[k]) n[k] = (n[k] || 0) + 1; });
    var top = Math.max.apply(null, [0].concat(Object.keys(n).map(function (k) { return n[k]; })));
    if (top < 2) return { special: 'unclear' };
    return { types: Object.keys(data.types).filter(function (k) { return n[k] === top; }).slice(0, 2) };
  }

  function render(focus) {
    var q = data.questions[i];
    $('.quiz-count').textContent = (i + 1) + ' / ' + data.questions.length;
    $('.quiz-q').textContent = q.q;
    $('.quiz-progress i').style.width = (i / data.questions.length * 100) + '%';
    $('.quiz-back').hidden = i === 0;
    var a = $('.quiz-answers');
    a.textContent = '';
    q.a.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = o[0];
      b.addEventListener('click', function () {
        picks[i] = o[1]; i++;
        if (i < data.questions.length) render(true); else finish();
      });
      a.appendChild(b);
    });
    if (focus) $('.quiz-q').focus({ preventScroll: true });
  }

  function finish() {
    var r = score(picks), s = r.special && data.special[r.special], sell = !s || s.sell;
    $('.quiz-progress i').style.width = '100%';
    ask.hidden = true; res.hidden = false;
    $('.score').textContent = s ? s.label : (r.types.length > 1 ? 'Your closest belly types' : 'Your closest belly type');
    $('h3').textContent = s ? s.title : r.types.map(function (k) { return data.types[k].name; }).join(' + ');
    var out = $('.type-text'); out.textContent = '';
    (s ? s.text : [].concat.apply([], r.types.map(function (k) { var t = data.types[k]; return [t.why, 'Where to start: ' + t.start]; }))).forEach(function (t) {
      var p = document.createElement('p'); p.textContent = t; out.appendChild(p);
    });
    $('.type-book').hidden = !(sell === true);
    $('.type-early').hidden = !(s && s.early);
    $('.type-free').hidden = !!(s && !s.sell);
    $('h3').focus({ preventScroll: true });
    box.scrollIntoView({ block: 'start' });
    track('self_check_complete');
  }

  function start() { i = 0; picks = []; ask.hidden = false; res.hidden = true; render(false); }
  $('.quiz-back').addEventListener('click', function () { i--; picks.length = i; render(true); });
  $('.quiz-again').addEventListener('click', start);
  box.querySelectorAll('[data-event]').forEach(function (a) { a.addEventListener('click', function () { track(a.dataset.event); }); });
  start();
})();
