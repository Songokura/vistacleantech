(function () {
  'use strict';
  var d = document, w = window;
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var ASSET_V = ((d.currentScript && d.currentScript.src.match(/[?&]v=([^&]+)/)) || [])[1] || '';

  /* Интро пропускается при переходе по якорю или уже прокрученной странице */
  if (location.hash || (w.scrollY || 0) > 80) d.documentElement.classList.add('no-intro');

  /* ---------- Языки: RU в разметке, KZ и EN - отдельными файлами ---------- */
  var I18N = { ru: {} };
  var LANG_FILES = { kk: { file: 'assets/lang/kk.js', global: 'SITE_KK' }, en: { file: 'assets/lang/en.js', global: 'SITE_EN' } };
  var META = { ru: { title: d.title, desc: (d.querySelector('meta[name="description"]') || {}).content || '' } };
  var nodes = {}, phNodes = {};
  d.querySelectorAll('[data-i]').forEach(function (el) {
    var k = el.getAttribute('data-i');
    (nodes[k] = nodes[k] || []).push(el);
    if (!(k in I18N.ru)) I18N.ru[k] = el.innerHTML;
  });
  d.querySelectorAll('[data-i-ph]').forEach(function (el) {
    var k = el.getAttribute('data-i-ph');
    (phNodes[k] = phNodes[k] || []).push(el);
    if (!(k in I18N.ru)) I18N.ru[k] = el.getAttribute('placeholder') || '';
  });
  /* Метки этапов карты в разметке не стоят - русский текст задан здесь */
  var MAP_TAGS = { 'map.tag1': 'Разметка зон', 'map.tag2': 'Уборка: галерея A', 'map.tag3': 'Отчёт отправлен', 'map.tag4': 'Уборка: галерея B', 'map.tag5': 'Уборка: атриум' };
  for (var mk in MAP_TAGS) if (!(mk in I18N.ru)) I18N.ru[mk] = MAP_TAGS[mk];
  var curLang = 'ru';
  function t(key) { var dict = I18N[curLang] || {}; return key in dict ? dict[key] : I18N.ru[key]; }
  function loadLang(lang, done) {
    var cfg = LANG_FILES[lang];
    if (I18N[lang] || !cfg) return done();
    var s = d.createElement('script');
    s.src = cfg.file + (ASSET_V ? '?v=' + ASSET_V : '');
    s.onload = function () { if (w[cfg.global]) I18N[lang] = w[cfg.global]; done(); };
    s.onerror = function () { done(); };
    d.head.appendChild(s);
  }
  function applyLang(lang) {
    if (!I18N[lang]) lang = 'ru';
    curLang = lang;
    Object.keys(nodes).forEach(function (k) {
      var v = t(k);
      nodes[k].forEach(function (el) {
        if (el.namespaceURI === 'http://www.w3.org/2000/svg' || el.tagName === 'OPTION') el.textContent = v.replace(/&nbsp;/g, ' ');
        else el.innerHTML = v;
      });
    });
    Object.keys(phNodes).forEach(function (k) { phNodes[k].forEach(function (el) { el.setAttribute('placeholder', t(k)); }); });
    d.querySelectorAll('[data-i-aria]').forEach(function (el) { var v = t(el.getAttribute('data-i-aria')); if (v) el.setAttribute('aria-label', v.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ')); });
    d.documentElement.lang = lang;
    var dict = I18N[lang];
    d.title = dict['meta.title'] || META.ru.title;
    var md = d.querySelector('meta[name="description"]');
    if (md) md.content = dict['meta.desc'] || META.ru.desc;
    d.querySelectorAll('.lang-b').forEach(function (b) {
      var on = b.dataset.lang === lang;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-active', on);
    });
    lastTag = -1; mapTick();
    fitAll();
    if (typeof plates !== 'undefined' && plates) plateLayout();
  }
  function setLang(lang, save) {
    if (!LANG_FILES[lang]) lang = 'ru';
    loadLang(lang, function () {
      applyLang(lang);
      if (save) { try { localStorage.setItem('lang', lang); } catch (e) {} }
    });
  }
  d.querySelectorAll('.lang-b').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.dataset.lang, true); });
  });

  /* fitText: дисплейные заголовки уменьшаются шагом 5%, пока самое длинное слово не влезет */
  var fitEls = d.querySelectorAll('[data-fit]');
  function fitOne(el) {
    el.style.fontSize = '';
    var base = parseFloat(getComputedStyle(el).fontSize), size = base, n = 0;
    while (el.scrollWidth > el.clientWidth + 1 && n < 8) { size *= .95; el.style.fontSize = size + 'px'; n++; }
  }
  function fitAll() { fitEls.forEach(fitOne); }

  /* ---------- Шапка ---------- */
  var hdr = d.getElementById('hdr');
  function hdrState() { hdr.classList.toggle('is-solid', (w.scrollY || 0) > 24); }

  /* Бургер */
  var burger = d.getElementById('burger');
  function openMenu(open) {
    d.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
  }
  burger.addEventListener('click', function () { openMenu(!d.body.classList.contains('menu-open')); });
  d.querySelectorAll('#nav a').forEach(function (a) { a.addEventListener('click', function () { openMenu(false); }); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.body.classList.contains('menu-open')) openMenu(false); });

  /* Якоря: своя прокрутка с учётом шапки */
  var hdrH = function () { return hdr.offsetHeight; };
  d.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href').slice(1);
      var tg = id && d.getElementById(id);
      if (!tg) return;
      e.preventDefault();
      if (a.dataset.need || a.dataset.dir || a.dataset.obj) prefill(a.dataset);
      var top = docTop(tg) - (id === 'hero' || id === 'map' ? 0 : hdrH() - 1);
      w.scrollTo({ top: top, behavior: 'smooth' });
      if (history.pushState) history.pushState(null, '', '#' + id);
    });
  });

  /* Проявления медиа */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .12 });
  d.querySelectorAll('.rv').forEach(function (el) { io.observe(el); });

  /* ---------- Карта объекта - сцена идёт сама, пока видна ---------- */
  var mapw = d.getElementById('map');
  var mapCard = d.getElementById('mapCard');
  var route = d.getElementById('mapRoute');
  var cover = d.getElementById('mapCover');
  var walls = mapCard.querySelector('.map-walls');
  var bot = d.getElementById('mapBot');
  var tag = d.getElementById('mapTag');
  var steps = d.querySelectorAll('#mapSteps li');
  var len = route.getTotalLength();
  var A_END = 970, B_END = 2270; /* длина маршрута на выходе из галереи A и из галереи B */
  var MAP_DUR = 14000, MAP_HOLD = 2600, MAP_LOOP = .26;
  route.style.strokeDasharray = cover.style.strokeDasharray = len + ' ' + len;
  walls.style.strokeDasharray = '2000 2000';
  var lastTag = -1, lastStep = -1, mapP = 0;
  function mapTick() {
    var p = mapP;
    var m = .4 + .6 * easeOut(clamp(p / .12));
    var z = easeOut(clamp((p - .1) / .14));
    var rp = clamp((p - .3) / .62);
    var done = clamp((p - .92) / .08);
    var L = len * rp;
    walls.style.strokeDashoffset = (2000 * (1 - m)).toFixed(1);
    route.style.strokeDashoffset = cover.style.strokeDashoffset = (len - L).toFixed(1);
    route.style.visibility = cover.style.visibility = L < 1 ? 'hidden' : 'visible';
    mapCard.style.setProperty('--m', m.toFixed(3));
    mapCard.style.setProperty('--z', z.toFixed(3));
    mapCard.style.setProperty('--bot', p > .28 ? 1 : 0);
    mapCard.style.setProperty('--done', done.toFixed(3));
    var pt = route.getPointAtLength(L);
    var pt2 = route.getPointAtLength(Math.min(len, L + 2));
    var ang = L >= len - 2 ? 0 : Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI;
    bot.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ') rotate(' + ang.toFixed(0) + ') scale(1.6)');
    var ti = p < .12 ? 0 : p < .3 ? 1 : p >= .92 ? 3 : L < A_END ? 2 : L < B_END ? 4 : 5;
    if (ti !== lastTag) { tag.textContent = t('map.tag' + ti); lastTag = ti; }
    var si = p < .12 ? 0 : p < .3 ? 1 : 2;
    if (si !== lastStep) { steps.forEach(function (li, i) { li.classList.toggle('is-on', i === si); }); lastStep = si; }
  }
  var mapRun = false, mapT0 = 0, mapFrom = 0;
  function mapFrame(now) {
    if (!mapRun) return;
    var e = now - mapT0, span = MAP_DUR * (1 - mapFrom);
    if (e < span) mapP = mapFrom + (1 - mapFrom) * e / span;
    else if (e < span + MAP_HOLD) mapP = 1;
    else { mapFrom = MAP_LOOP; mapT0 = now; mapP = MAP_LOOP; }
    mapTick();
    w.requestAnimationFrame(mapFrame);
  }
  if (w.matchMedia('(prefers-reduced-motion: reduce)').matches) { mapP = 1; }
  else {
    new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !mapRun) { mapRun = true; mapFrom = mapP >= 1 ? MAP_LOOP : mapP; mapT0 = performance.now(); w.requestAnimationFrame(mapFrame); }
      else if (!vis) mapRun = false;
    }, { threshold: .35 }).observe(mapCard);
  }

  /* ---------- Ленты со стрелками (объекты, ролики): шаг - одна карточка ---------- */
  var lensStates = [];
  function setupLens(id, prevId, nextId) {
    var lens = d.getElementById(id), prev = d.getElementById(prevId), next = d.getElementById(nextId);
    if (!lens || !prev || !next) return;
    function step() {
      var c = lens.firstElementChild;
      var gap = parseFloat(getComputedStyle(lens).columnGap) || 18;
      return c ? c.getBoundingClientRect().width + gap : 300;
    }
    function state() {
      var max = lens.scrollWidth - lens.clientWidth;
      prev.hidden = next.hidden = max <= 1;
      prev.disabled = lens.scrollLeft < 4;
      next.disabled = lens.scrollLeft > max - 4;
    }
    prev.addEventListener('click', function () { lens.scrollBy({ left: -step(), behavior: 'smooth' }); });
    next.addEventListener('click', function () { lens.scrollBy({ left: step(), behavior: 'smooth' }); });
    lens.addEventListener('scroll', state, { passive: true });
    lens.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { lens.scrollBy({ left: step(), behavior: 'smooth' }); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { lens.scrollBy({ left: -step(), behavior: 'smooth' }); e.preventDefault(); }
    });
    lensStates.push(state);
  }
  setupLens('lens', 'lensPrev', 'lensNext');
  setupLens('works', 'worksPrev', 'worksNext');
  function lensState() { lensStates.forEach(function (f) { f(); }); }

  /* ---------- Немые петли: грузятся и играют только в кадре ---------- */
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var loops = d.querySelectorAll('video.loop');
  if (!reduce && 'IntersectionObserver' in w) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting) {
          if (!v.src) { v.src = v.dataset.src; }
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        } else if (!v.paused) v.pause();
      });
    }, { rootMargin: '120px 0px', threshold: .2 });
    loops.forEach(function (v) { vio.observe(v); });
  }

  /* ---------- Окно видео: YouTube или свой ролик по клику ---------- */
  var vm = d.getElementById('vmodal'), vmFrame = d.getElementById('vmFrame');
  function closeVideo() { if (vm.open) vm.close(); }
  if (vm && vm.showModal) {
    d.querySelectorAll('[data-yt],[data-mp4]').forEach(function (b) {
      b.addEventListener('click', function () {
        vmFrame.innerHTML = '';
        var el;
        if (b.dataset.yt) {
          el = d.createElement('iframe');
          el.src = 'https://www.youtube-nocookie.com/embed/' + b.dataset.yt + '?autoplay=1&rel=0&playsinline=1';
          el.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        } else {
          el = d.createElement('video');
          el.src = b.dataset.mp4 + (ASSET_V ? '?v=' + ASSET_V : '');
          el.controls = true; el.autoplay = true; el.playsInline = true;
        }
        el.title = b.textContent.trim();
        vmFrame.appendChild(el);
        vm.showModal();
      });
    });
    d.getElementById('vmClose').addEventListener('click', closeVideo);
    vm.addEventListener('click', function (e) { if (e.target === vm) closeVideo(); });
    vm.addEventListener('close', function () { if (!vm.open) vmFrame.innerHTML = ''; });
  } else if (vm) {
    d.querySelectorAll('[data-yt]').forEach(function (b) {
      b.addEventListener('click', function () { w.open('https://www.youtube.com/watch?v=' + b.dataset.yt, '_blank', 'noopener'); });
    });
  }

  /* ---------- Липкая панель: после половины героя, прячется на контактах ---------- */
  var sticky = d.getElementById('sticky');
  var hero = d.getElementById('hero');
  var contacts = d.getElementById('contacts');
  function stickyState() {
    var y = w.scrollY || 0;
    var H = w.innerHeight;
    var show = y > hero.offsetHeight * .55 && contacts.getBoundingClientRect().top > H * .6;
    sticky.classList.toggle('on', show);
  }

  /* ---------- Конверсии Google Ads: звонок, WhatsApp, форма ----------
     Два рекламных кабинета на один сайт: каждый получает свою метку.
     Каждый тип - один раз за сеанс; ценность задаётся в настройках конверсии в кабинете. */
  var CV = {
    tel: ['AW-18564643726/ClZwCIPbhs8dEI73p5RF', 'AW-17866151629/Rll_CMHTlJ8dEM2tn8dC'],
    form: ['AW-18564643726/lOtwCIeJ9LQdEI73p5RF', 'AW-17866151629/jI5PCMnYjZ8dEM2tn8dC'],
    contact: ['AW-18564643726/u3xICJ29ls8dEI73p5RF', 'AW-17866151629/I4EwCLPFlZ8dEM2tn8dC']
  };
  var sentCv = {};
  function conv(kind) {
    if (typeof w.gtag !== 'function' || sentCv[kind]) return;
    var key = 'cv-' + kind;
    try { if (w.sessionStorage.getItem(key)) return; w.sessionStorage.setItem(key, '1'); } catch (e) {}
    sentCv[kind] = 1;
    CV[kind].forEach(function (id) { w.gtag('event', 'conversion', { send_to: id, transport_type: 'beacon' }); });
  }
  w.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/^tel:/i.test(h)) conv('tel');
    else if (/wa\.me|whatsapp/i.test(h)) conv('contact');
  }, true);

  /* ---------- Форма: предзаполнение из кнопок и отправка в WhatsApp ---------- */
  var form = d.getElementById('leadForm');
  var err = d.getElementById('fErr');
  function setSelectByRu(sel, ruText) {
    var opts = sel.querySelectorAll('option');
    for (var i = 0; i < opts.length; i++) {
      var k = opts[i].getAttribute('data-i');
      if ((k && I18N.ru[k] === ruText) || opts[i].value === ruText) { sel.selectedIndex = i; return; }
    }
  }
  function prefill(ds) {
    var need = d.getElementById('f-need'), obj = d.getElementById('f-object'), task = d.getElementById('f-task');
    if (ds.need) setSelectByRu(need, ds.need);
    if (ds.obj) setSelectByRu(obj, ds.obj);
    if (ds.dir && !task.value) task.value = ds.dir;
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = function (id) { return (d.getElementById(id).value || '').trim(); };
    if (v('f-website')) return;
    var ok = v('f-name') && v('f-phone').replace(/\D/g, '').length >= 10 && d.getElementById('f-agree').checked;
    err.hidden = !!ok;
    if (!ok) { err.textContent = t('fm.err'); return; }
    var lbl = function (k) { return t(k).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' '); };
    var lines = ['CleanTech by VISTA',
      lbl('fm.name') + ': ' + v('f-name'),
      lbl('fm.phone') + ': ' + v('f-phone'),
      v('f-company') ? lbl('fm.company') + ': ' + v('f-company') : '',
      v('f-object') ? lbl('fm.object') + ': ' + v('f-object') : '',
      lbl('fm.need') + ': ' + v('f-need'),
      v('f-task') ? lbl('fm.task') + ': ' + v('f-task') : '',
      v('f-comment') ? lbl('fm.comment') + ': ' + v('f-comment') : ''].filter(Boolean);
    conv('form');
    w.open('https://wa.me/77018770033?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
    var btn = form.querySelector('button[type=submit] span');
    btn.textContent = t('fm.sent') || 'Заявка открыта в WhatsApp - нажмите «Отправить»';
    form.classList.add('is-sent');
  });

  /* ---------- Плиты: стопка экранов и скан лидара ---------- */
  var root = d.documentElement;
  var reduceM = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var secs = [].slice.call(d.querySelectorAll('main > section'));
  var plates = secs.filter(function (s) { return s.classList.contains('plate'); });
  var scans = [].slice.call(d.querySelectorAll('.scan'));
  var heroEl = d.getElementById('hero');
  var VH = root.clientHeight;
  root.classList.add('js-scan');
  /* Позиция в потоке без учёта залипания - для якорей */
  function docTop(el) {
    root.classList.add('pl-off');
    var y = el.getBoundingClientRect().top + w.scrollY;
    root.classList.remove('pl-off');
    return y;
  }
  /* Высокая плита залипает нижним краем: top = экран - высота */
  function plateLayout() {
    if (!plates) return;
    VH = root.clientHeight;
    plates.forEach(function (p) {
      var h = p.offsetHeight;
      p._top = Math.min(0, VH - h);
      p.style.top = p._top + 'px';
      p.style.transformOrigin = '50% ' + Math.round(h <= VH ? h / 2 : h - VH / 2) + 'px';
      p._h = h;
    });
    scans.forEach(function (e) { e._h = e.offsetHeight; });
    plateTick();
  }
  function setVar(el, name, v) {
    var k = '_' + name;
    if (el[k] === v) return;
    el[k] = v; el.style.setProperty(name, v);
  }
  function plateTick() {
    /* чтение пакетом */
    var tops = secs.map(function (s) { return s.getBoundingClientRect().top; });
    var stops = scans.map(function (e) { return e.getBoundingClientRect().top; });
    var y = w.scrollY || 0;
    /* запись */
    secs.forEach(function (s, i) {
      var prev = secs[i - 1];
      if (!prev || !prev.classList.contains('plate')) return;
      /* плита ниже экрана (герой на большом мониторе): фаза от её высоты, иначе она тускнеет до прокрутки */
      var en = clamp(1 - tops[i] / Math.min(VH, prev._h || VH));
      setVar(s, '--enter', en.toFixed(3));
      setVar(prev, '--exit', reduceM ? '0' : en.toFixed(3));
      var gone = en >= 1;
      if (gone !== prev.classList.contains('gone')) {
        prev.classList.toggle('gone', gone);
        prev.querySelectorAll('video').forEach(function (v) {
          if (gone) v.pause();
          else if (v.src && !reduceM) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
        });
      }
    });
    var hh = heroEl._h || heroEl.offsetHeight;
    setVar(heroEl, '--hs', reduceM ? '0' : clamp(y / (Math.max(0, hh - VH) + VH * .38)).toFixed(3));
    scans.forEach(function (e, i) {
      var pl = e._pl === undefined ? (e._pl = e.closest('.plate')) : e._pl;
      var stuck = pl && y > 0 && Math.abs(tops[secs.indexOf(pl)] - (pl._top || 0)) < 2;
      var p = reduceM || stuck ? 1 : clamp((VH * .85 - stops[i]) / (VH * .25 + Math.min(e._h || 400, VH) * .55));
      var a = p;
      setVar(e, '--sa', (a * 182).toFixed(1) + 'deg');
      setVar(e, '--so', p <= 0 ? '0' : Math.min(1, (1 - p) * 5).toFixed(2));
      e.classList.toggle('done', p >= 1);
    });
  }

  /* ---------- Один цикл чтения на кадр ---------- */
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    w.requestAnimationFrame(function () { hdrState(); stickyState(); plateTick(); ticking = false; });
  }
  w.addEventListener('scroll', onScroll, { passive: true });
  var lastW = w.innerWidth;
  w.addEventListener('resize', function () {
    if (w.innerWidth === lastW) return;
    lastW = w.innerWidth;
    lensState(); fitAll(); plateLayout(); onScroll();
  });
  w.addEventListener('load', function () { lensState(); plateLayout(); });
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { fitAll(); plateLayout(); });

  /* ---------- Герой: карусель техники ---------- */
  (function () {
    var box = d.getElementById('hshow'); if (!box) return;
    var sl = [].slice.call(box.querySelectorAll('.hs')), dots = [].slice.call(box.querySelectorAll('.hs-dot'));
    var cur = 0, T = 4200, timer = null, hover = false;
    var still = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.style.setProperty('--hs-t', T / 1000 + 's');
    function show(i) {
      cur = (i + sl.length) % sl.length;
      sl.forEach(function (s, k) { s.classList.toggle('is-on', k === cur); if (k === cur) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true'); });
      dots.forEach(function (b, k) { b.classList.remove('is-on'); b.removeAttribute('aria-current'); });
      void box.offsetWidth;
      dots[cur].classList.add('is-on'); dots[cur].setAttribute('aria-current', 'true');
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function start() { stop(); if (still || hover || d.hidden) return; box.classList.remove('is-paused'); timer = setInterval(function () { show(cur + 1); }, T); }
    if (still) box.classList.add('is-static');
    dots.forEach(function (b, k) { b.addEventListener('click', function () { show(k); start(); }); });
    box.addEventListener('mouseenter', function () { hover = true; stop(); box.classList.add('is-paused'); });
    box.addEventListener('mouseleave', function () { hover = false; show(cur); start(); });
    d.addEventListener('visibilitychange', function () { if (d.hidden) stop(); else start(); });
    start();
  })();

  /* Старт: ?lang= главнее сохранённого выбора; язык браузера не угадываем */
  var forced = (location.search.match(/[?&]lang=(ru|kk|en)/) || [])[1];
  var saved = '';
  try { saved = localStorage.getItem('lang') || ''; } catch (e) {}
  var startLang = forced || saved || 'ru';
  hdrState(); mapTick(); lensState(); stickyState(); plateLayout();
  if (startLang !== 'ru') setLang(startLang, false);
  else { d.querySelectorAll('.lang-b').forEach(function (b) { b.classList.toggle('is-active', b.dataset.lang === 'ru'); }); fitAll(); }
})();
