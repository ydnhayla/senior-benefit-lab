/*!
 * 어르신 혜택·경로우대 진단소 — 화면 조작
 * 입력 → 진단 → 혜택 카드·할 일·요약 카드. 모든 값은 브라우저 안에서만 다룹니다.
 */
(function () {
  'use strict';

  var L = window.SeniorBenefit;
  var $ = function (id) { return document.getElementById(id); };
  var STORE = 'seniorBenefitLab.v1';
  var current = null;
  var silent = false;

  function toast(msg) {
    var t = $('toast');
    if (!t) { return; }
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('is-on'); }, 2200);
  }

  function val(id) { var el = $(id); return el ? el.value : ''; }
  function checked(id) { var el = $(id); return !!(el && el.checked); }
  function setChecked(id, on) { var el = $(id); if (el) { el.checked = !!on; } }
  function setVal(id, v) { var el = $(id); if (el) { el.value = v; } }
  function digits(el) {
    var raw = String(el.value).slice(0, el.selectionStart || 0);
    return (raw.match(/\d/g) || []).length;
  }
  function placeCaret(el, count) {
    if (document.activeElement !== el) { return; }
    var seen = 0, pos = el.value.length;
    for (var i = 0; i < el.value.length; i++) {
      if (/\d/.test(el.value[i])) { seen++; if (seen === count) { pos = i + 1; break; } }
    }
    try { el.setSelectionRange(pos, pos); } catch (e) { /* noop */ }
  }

  function bindMoneyInputs() {
    Array.prototype.forEach.call(document.querySelectorAll('input.money'), function (el) {
      el.addEventListener('input', function () {
        var caret = digits(el);
        var d = el.value.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, 9);
        el.value = d ? L.comma(d) : '';
        placeCaret(el, caret);
        schedule();
      });
    });
  }

  function readProfile() {
    return {
      birthYear: L.num(val('birth')),
      female: val('sex') === 'f',
      region: val('region'),
      household: L.num(val('household')),
      basic: val('basic'),
      pension: checked('pension'),
      disability: checked('disability'),
      alone: checked('alone'),
      dementia: val('dementia'),
      telecom: L.num(val('telecom')),
      subwayRides: L.num(val('subwayRides')),
      subwayFare: L.num(val('subwayFare')),
      busRides: L.num(val('busRides')),
      busFare: L.num(val('busFare')),
      ktxRound: L.num(val('ktxRound')),
      ktxFare: L.num(val('ktxFare'))
    };
  }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(readProfile())); } catch (e) { /* noop */ }
  }

  function restore() {
    var raw = null;
    try { raw = localStorage.getItem(STORE); } catch (e) { raw = null; }
    if (!raw) { return false; }
    var p;
    try { p = JSON.parse(raw); } catch (e) { return false; }
    if (!p) { return false; }
    setVal('birth', p.birthYear || 1955);
    setVal('sex', p.female ? 'f' : 'm');
    setVal('region', p.region || 'seoul');
    setVal('household', p.household || 1);
    setVal('basic', p.basic || 'none');
    setChecked('pension', p.pension);
    setChecked('disability', p.disability);
    setChecked('alone', p.alone);
    setVal('dementia', p.dementia || 'none');
    setVal('telecom', p.telecom === undefined ? '30,000' : L.comma(p.telecom));
    setVal('subwayRides', p.subwayRides === undefined ? 20 : p.subwayRides);
    setVal('subwayFare', L.comma(p.subwayFare === undefined ? 1550 : p.subwayFare));
    setVal('busRides', p.busRides === undefined ? 10 : p.busRides);
    setVal('busFare', L.comma(p.busFare === undefined ? 1500 : p.busFare));
    setVal('ktxRound', p.ktxRound === undefined ? 2 : p.ktxRound);
    setVal('ktxFare', L.comma(p.ktxFare === undefined ? 50000 : p.ktxFare));
    return true;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  var GROUP_META = {
    cash: { title: '현금·바우처', desc: '신청하면 계좌나 카드로 들어오는 돈입니다.' },
    transit: { title: '교통·생활비', desc: '낼 돈이 줄어드는 항목입니다.' },
    health: { title: '의료·건강', desc: '병원·검진에서 바로 쓰는 혜택입니다.' },
    care: { title: '돌봄·일자리', desc: '서비스와 활동 소득입니다.' },
    check: { title: '한 번 더 확인할 것', desc: '소득·재산 심사나 지자체 조례에 따라 달라집니다.' }
  };

  function cardHtml(it) {
    var amount = it.amount > 0
      ? '<span class="sb-amt">' + esc(it.amountLabel) + '</span>'
      : '<span class="sb-amt sb-amt--soft">' + esc(it.amountLabel) + '</span>';
    return '<li class="sb-card" data-id="' + it.id + '">' +
      '<div class="sb-card__top"><h3>' + esc(it.name) + '</h3>' +
      '<span class="sb-tag">' + esc(it.tag) + '</span></div>' +
      amount +
      '<p class="sb-why">' + esc(it.why) + '</p>' +
      '<p class="sb-apply"><b>신청</b> ' + esc(it.apply) + ' · <a href="' + it.link +
      '" target="_blank" rel="noopener noreferrer">공식 안내</a></p>' +
      '</li>';
  }

  function render(res) {
    current = res;
    var t = res.totals;
    var age = res.profile.age;

    $('sum').innerHTML = t.count
      ? '<span class="sb-big">연 ' + L.manwon(t.sum) + '</span>'
      : '<span class="sb-big sb-big--empty">정보를 넣어 주세요</span>';
    $('sumSub').textContent = L.summaryLine(res);

    var chips = [
      ['현금·바우처', L.manwon(t.cash)],
      ['절약', L.manwon(t.savings)],
      ['혜택', t.count + '가지']
    ];
    if (t.income > 0) { chips.push(['활동 소득(별도)', L.manwon(t.income)]); }
    $('sumChips').innerHTML = chips.map(function (c) {
      return '<span class="chip"><b>' + esc(c[1]) + '</b> ' + esc(c[0]) + '</span>';
    }).join('');

    $('ageNote').innerHTML = '만 <b>' + age + '세</b>로 계산했습니다. ' + res.region.name +
      ' 기준 도시철도 무임은 ' + (res.region.metro ? '만 ' + res.region.metroAge + '세 이상' : '해당 없음(도시철도 없음)') +
      (res.region.busAge ? ', 시내버스 무임은 만 ' + res.region.busAge + '세 이상' : ', 시내버스는 지자체 확인 필요') + '입니다.';

    var byGroup = {};
    res.items.forEach(function (it) {
      (byGroup[it.group] = byGroup[it.group] || []).push(it);
    });

    var html = '';
    ['cash', 'transit', 'health', 'care', 'check'].forEach(function (g) {
      var list = byGroup[g];
      if (!list || !list.length) { return; }
      var meta = GROUP_META[g];
      html += '<section class="sb-group" data-group="' + g + '">' +
        '<div class="sb-group__head"><h3>' + meta.title + '</h3><span>' + list.length + '가지 · ' + meta.desc + '</span></div>' +
        '<ul class="sb-list">' + list.map(cardHtml).join('') + '</ul></section>';
    });
    $('groups').innerHTML = html;

    $('todo').innerHTML = res.todo.map(function (item, i) {
      return '<li class="sb-todo"><span class="sb-todo__no">' + (i + 1) + '</span>' +
        '<div><b>' + esc(item.title) + '</b><p>' + esc(item.body) + '</p></div>' +
        '<span class="sb-todo__money">' + esc(item.money) + '</span></li>';
    }).join('');

    $('resultActions').removeAttribute('hidden');
    highlightRegion(res.profile.region);
    if (!silent) { save(); }
  }

  function highlightRegion(region) {
    Array.prototype.forEach.call(document.querySelectorAll('#regionTable tbody tr'), function (tr) {
      var on = tr.getAttribute('data-region') === region;
      tr.classList.toggle('is-on', on);
      if (on) {
        var label = tr.querySelector('th');
        if (label) { label.innerHTML = label.textContent.replace(' ← 지금', '') + ' ← 지금'; }
      } else {
        var th = tr.querySelector('th');
        if (th) { th.textContent = th.textContent.replace(' ← 지금', ''); }
      }
    });
  }

  function schedule() {
    clearTimeout(schedule._t);
    schedule._t = setTimeout(function () {
      if (silent) { return; }
      render(L.build(readProfile()));
    }, 120);
  }

  /* ---------------- 요약 카드 PNG ---------------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawCard(res) {
    var canvas = $('canvas-card');
    if (!canvas) { return null; }
    var W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#fbf7ee');
    g.addColorStop(1, '#f2ead8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(168,63,44,.35)';
    ctx.lineWidth = 6;
    roundRect(ctx, 34, 34, W - 68, H - 68, 28);
    ctx.stroke();

    ctx.fillStyle = '#a83f2c';
    ctx.beginPath();
    ctx.arc(W / 2, 150, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf8';
    ctx.font = 'bold 44px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('福', W / 2, 167);

    ctx.fillStyle = '#4d566c';
    ctx.font = '30px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    ctx.fillText('어르신 혜택·경로우대 진단', W / 2, 250);

    ctx.fillStyle = '#1e2434';
    ctx.font = 'bold 84px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    ctx.fillText('연 ' + L.manwon(res.totals.sum), W / 2, 360);

    ctx.fillStyle = '#6f7789';
    ctx.font = '30px "Apple SD Gothic NeO","Malgun Gothic",sans-serif';
    ctx.fillText('현금·바우처 ' + L.manwon(res.totals.cash) + ' · 절약 ' + L.manwon(res.totals.savings), W / 2, 412);

    var items = res.items.filter(function (i) { return i.group !== 'check'; }).slice(0, 6);
    ctx.textAlign = 'left';
    items.forEach(function (it, i) {
      var y = 500 + i * 96;
      ctx.fillStyle = i % 2 ? 'rgba(30,36,52,.04)' : 'rgba(193,145,58,.10)';
      roundRect(ctx, 90, y - 52, W - 180, 76, 16);
      ctx.fill();
      ctx.fillStyle = '#1e2434';
      ctx.font = 'bold 34px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
      ctx.fillText(it.name.length > 18 ? it.name.slice(0, 17) + '…' : it.name, 120, y);
      ctx.fillStyle = '#a83f2c';
      ctx.font = 'bold 30px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(it.amount > 0 ? L.manwon(it.amount) : '무료·확인', W - 120, y);
      ctx.textAlign = 'left';
    });

    ctx.fillStyle = '#4d566c';
    ctx.font = '28px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    ctx.fillText('만 ' + res.profile.age + '세 · ' + res.region.name + ' · ' + L.ASOF, 100, H - 150);

    ctx.fillStyle = '#8a3021';
    ctx.font = 'bold 30px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    ctx.fillText('어르신 혜택 진단소', 100, H - 96);
    ctx.fillStyle = '#6f7789';
    ctx.font = '26px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    ctx.fillText('ydnhayla.github.io/senior-benefit-lab', 100, H - 58);

    return canvas.toDataURL('image/png');
  }

  function downloadPng() {
    if (!current) { return; }
    var url = drawCard(current);
    if (!url) { return; }
    var a = document.createElement('a');
    a.href = url;
    a.download = 'senior-benefit-' + current.profile.age + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('요약 카드를 저장했습니다');
  }

  function copyResult() {
    if (!current) { return; }
    var lines = [];
    lines.push('어르신 혜택 진단 — 만 ' + current.profile.age + '세, ' + current.region.name);
    lines.push('연 ' + L.manwon(current.totals.sum) + ' (현금·바우처 ' + L.manwon(current.totals.cash) + ' + 절약 ' + L.manwon(current.totals.savings) + ')');
    current.items.forEach(function (it) {
      if (it.group === 'check') { return; }
      lines.push('· ' + it.name + ' — ' + it.amountLabel);
    });
    var text = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('결과를 복사했습니다'); },
        function () { toast('복사하지 못했습니다'); });
    } else {
      toast('복사를 지원하지 않는 브라우저입니다');
    }
  }

  /* ---------------- 예시·초기화 ---------------- */
  function fillDemo() {
    setVal('birth', 1953);
    setVal('sex', 'f');
    setVal('region', 'seoul');
    setVal('household', 2);
    setVal('basic', 'none');
    setChecked('pension', true);
    setChecked('disability', false);
    setChecked('alone', false);
    setVal('dementia', 'none');
    setVal('telecom', '33,000');
    setVal('subwayRides', 24);
    setVal('subwayFare', '1,550');
    setVal('busRides', 12);
    setVal('busFare', '1,500');
    setVal('ktxRound', 3);
    setVal('ktxFare', '59,800');
    render(L.build(readProfile()));
    toast('예시(만 73세·서울·기초연금)로 채웠습니다');
  }

  function resetAll() {
    setVal('birth', 1955);
    setVal('sex', 'f');
    setVal('region', 'seoul');
    setVal('household', 1);
    setVal('basic', 'none');
    setChecked('pension', false);
    setChecked('disability', false);
    setChecked('alone', false);
    setVal('dementia', 'none');
    setVal('telecom', '30,000');
    setVal('subwayRides', 20);
    setVal('subwayFare', '1,550');
    setVal('busRides', 10);
    setVal('busFare', '1,500');
    setVal('ktxRound', 2);
    setVal('ktxFare', '50,000');
    try { localStorage.removeItem(STORE); } catch (e) { /* noop */ }
    clearTimeout(schedule._t);
    silent = true;
    render(L.build(readProfile()));
    silent = false;
    toast('입력을 초기화했습니다');
  }

  /* ---------------- 시작 ---------------- */
  function init() {
    restore();
    bindMoneyInputs();
    Array.prototype.forEach.call(document.querySelectorAll('#form input, #form select'), function (el) {
      el.addEventListener('change', schedule);
      el.addEventListener('input', schedule);
    });
    var demo = $('demo');
    if (demo) { demo.addEventListener('click', fillDemo); }
    var reset = $('reset');
    if (reset) { reset.addEventListener('click', resetAll); }
    var print = $('print');
    if (print) { print.addEventListener('click', function () { window.print(); }); }
    var card = $('card');
    if (card) { card.addEventListener('click', downloadPng); }
    var copy = $('copy');
    if (copy) { copy.addEventListener('click', copyResult); }
    render(L.build(readProfile()));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
