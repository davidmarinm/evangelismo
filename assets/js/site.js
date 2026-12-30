/* Menú, vistas, búsqueda y visor de versículos (Biblia.com / Logos) */
(function () {
  'use strict';
  var doc = document, body = doc.body;
  doc.documentElement.classList.remove('no-js');
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  // ---------- menú móvil
  var nav = doc.getElementById('gnav'), tg = doc.getElementById('navToggle');
  if (nav && tg) {
    tg.addEventListener('click', function () {
      var o = nav.classList.toggle('open'); tg.setAttribute('aria-expanded', o ? 'true' : 'false');
    });
    doc.addEventListener('click', function (e) {
      if (nav.classList.contains('open') && !nav.contains(e.target)) { nav.classList.remove('open'); tg.setAttribute('aria-expanded', 'false'); }
    });
  }

  // ---------- vistas: todo / contenido / ayuda memoria / guía
  var seg = doc.getElementById('seg');
  var VIEWS = ['todo', 'contenido', 'ayuda', 'guia'];
  function setView(v, keep) {
    if (VIEWS.indexOf(v) < 0) v = 'todo';
    body.setAttribute('data-view', v);
    if (seg) seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === v ? 'true' : 'false'); });
    if (!keep) store('cj-view', v);
  }
  if (seg) {
    setView(store('cj-view') || 'todo', true);
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var y = window.scrollY; setView(b.dataset.v);
      runSearch(); window.scrollTo(0, y);
    });
  }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-goto]'); if (!a) return;
    var t = doc.getElementById(a.getAttribute('data-goto')); if (!t) return;
    e.preventDefault();
    var v = body.getAttribute('data-view');
    if (v === 'ayuda' || v === 'guia') setView('todo');
    t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (history.replaceState) history.replaceState(null, '', '#' + t.id);
  });

  // ---------- búsqueda dentro de la página
  var input = doc.getElementById('q'), box = doc.getElementById('qbox'), cnt = doc.getElementById('count');
  var timer;
  function norm(s) { var o = ''; for (var i = 0; i < s.length; i++) { var c = s.charAt(i); o += c.normalize ? c.normalize('NFD').charAt(0) : c; } return o.toLowerCase(); }
  function clearMarks(root) {
    root.querySelectorAll('mark[data-s]').forEach(function (m) { var p = m.parentNode; p.replaceChild(doc.createTextNode(m.textContent), m); p.normalize(); });
  }
  function runSearch() {
    if (!input) return;
    var q = norm(input.value.trim()), secs = doc.querySelectorAll('.sec');
    box.classList.toggle('has', input.value.length > 0);
    secs.forEach(function (s) { clearMarks(s); s.classList.remove('hide'); });
    if (q.length < 2) { cnt.textContent = ''; return; }
    var total = 0;
    secs.forEach(function (sec) {
      var n = 0, w = doc.createTreeWalker(sec, NodeFilter.SHOW_TEXT, null), nodes = [], t;
      while ((t = w.nextNode())) {
        var p = t.parentNode;
        if (!p || !p.getClientRects || /^(SCRIPT|STYLE)$/.test(p.nodeName)) continue;
        if (!p.getClientRects().length) continue;
        nodes.push(t);
      }
      nodes.forEach(function (tn) {
        var s = tn.nodeValue, ns = norm(s), idx = ns.indexOf(q);
        if (idx < 0) return;
        var frag = doc.createDocumentFragment(), last = 0;
        while (idx >= 0) {
          frag.appendChild(doc.createTextNode(s.slice(last, idx)));
          var m = doc.createElement('mark'); m.setAttribute('data-s', '1'); m.textContent = s.slice(idx, idx + q.length); frag.appendChild(m); n++;
          last = idx + q.length; idx = ns.indexOf(q, last);
        }
        frag.appendChild(doc.createTextNode(s.slice(last)));
        tn.parentNode.replaceChild(frag, tn);
      });
      if (!n) sec.classList.add('hide'); total += n;
    });
    cnt.textContent = total ? total + (total === 1 ? ' resultado' : ' resultados') : 'Sin resultados';
    var f = doc.querySelector('.sec:not(.hide) mark'); if (f && !window.__noscroll) f.scrollIntoView({ block: 'center' });
  }
  if (input) {
    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(runSearch, 160); });
    var x = box.querySelector('.x'); if (x) x.addEventListener('click', function () { input.value = ''; runSearch(); input.focus(); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape') { input.value = ''; runSearch(); } });
  }

  // ---------- visor de versículos
  var VERS = [{ k: 'nblh', n: 'NBLA' }, { k: 'rvr60', n: 'RVR60' }];
  var cur = null, ver = store('cj-ver') || 'nblh', scriptState = 0, vv;
  function build() {
    vv = doc.createElement('div'); vv.className = 'vv'; vv.setAttribute('role', 'dialog'); vv.setAttribute('aria-modal', 'true'); vv.setAttribute('aria-labelledby', 'vvT');
    vv.innerHTML = '<div class="vv-bg" data-x></div><div class="vv-p"><div class="vv-h"><h2 id="vvT"></h2><button class="vv-x" data-x aria-label="Cerrar">×</button></div>' +
      '<div class="vv-ver" id="vvV"></div><div class="vv-b"><div class="vv-load">Cargando el pasaje…</div><div class="vv-embed" id="vvE"></div>' +
      '<div class="vv-fb"><p>No se pudo mostrar el pasaje aquí. Ábrelo en Logos o en Biblia.com.</p></div></div>' +
      '<div class="vv-f"><span id="vvS">Texto: Biblia.com (Logos)</span><div class="vv-btns"><a class="btn btn-ghost" id="vvL" target="_blank" rel="noopener">Biblia.com</a><a class="btn" id="vvG" target="_blank" rel="noopener">Abrir en Logos</a></div></div></div>';
    doc.body.appendChild(vv);
    vv.addEventListener('click', function (e) { if (e.target.closest('[data-x]')) close(); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && vv.classList.contains('open')) close(); });
    var vb = vv.querySelector('#vvV');
    VERS.forEach(function (v) {
      var b = doc.createElement('button'); b.textContent = v.n; b.dataset.k = v.k; b.addEventListener('click', function () { ver = v.k; store('cj-ver', ver); render(); }); vb.appendChild(b);
    });
  }
  var LB = {Genesis:1,Exodus:2,Leviticus:3,Numbers:4,Deuteronomy:5,Joshua:6,Judges:7,Ruth:8,'1Samuel':9,'2Samuel':10,'1Kings':11,'2Kings':12,'1Chronicles':13,'2Chronicles':14,Ezra:15,Nehemiah:16,Esther:17,Job:18,Psalms:19,Proverbs:20,Ecclesiastes:21,SongofSolomon:22,Isaiah:23,Jeremiah:24,Lamentations:25,Ezekiel:26,Daniel:27,Hosea:28,Joel:29,Amos:30,Obadiah:31,Jonah:32,Micah:33,Nahum:34,Habakkuk:35,Zephaniah:36,Haggai:37,Zechariah:38,Malachi:39,Matthew:61,Mark:62,Luke:63,John:64,Acts:65,Romans:66,'1Corinthians':67,'2Corinthians':68,Galatians:69,Ephesians:70,Philippians:71,Colossians:72,'1Thessalonians':73,'2Thessalonians':74,'1Timothy':75,'2Timothy':76,Titus:77,Philemon:78,Hebrews:79,James:80,'1Peter':81,'2Peter':82,'1John':83,'2John':84,'3John':85,Jude:86,Revelation:87};
  function logosUrl() {
    var m = /^(\d?[A-Za-z]+)(\d+)\.(\d+)$/.exec((cur.s || '').trim());
    if (!m || !LB[m[1]]) return 'https://ref.ly/' + encodeURIComponent(cur.ly).replace(/%3A/g, ':');
    var n = LB[m[1]], ref = 'bible.' + n + '.' + m[2] + '.' + m[3];
    return 'https://app.logos.com/books/LLS%3A' + ver.toUpperCase() + '/references/' + ref;
  }
  function url() { return 'https://www.biblia.com/bible/' + ver + '/' + encodeURI(cur.path); }
  function render() {
    vv.querySelectorAll('#vvV button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.k === ver ? 'true' : 'false'); });
    vv.querySelector('#vvT').textContent = cur.lab;
    vv.querySelector('#vvL').href = url();
    vv.querySelector('#vvG').href = logosUrl();
    vv.querySelector('#vvS').textContent = 'Texto: Biblia.com (Logos)';
    vv.classList.remove('nofb', 'ready');
    var host = vv.querySelector('#vvE');
    host.innerHTML = '<biblia:bible layout="normal" resource="' + ver + '" width="100%" height="380" startingReference="' + cur.s + '"' + (cur.e ? ' endingReference="' + cur.e + '"' : '') +
      ' historyButtons="false" navigationBox="false" resourcePicker="false" fontFamily="inherit" showTitle="false"></biblia:bible>';
    function init() { try { window.logos.biblia.init(); } catch (e) { } }
    if (scriptState === 2) init();
    else if (scriptState === 0) {
      scriptState = 1;
      var s = doc.createElement('script'); s.src = 'https://biblia.com/api/logos.biblia.js'; s.async = true;
      s.onload = function () { scriptState = 2; init(); }; s.onerror = function () { scriptState = 3; };
      doc.head.appendChild(s);
    }
    var t0 = Date.now(), my = cur;
    (function chk() {
      if (!vv.classList.contains('open') || cur !== my) return;
      if (host.querySelector('iframe')) { vv.classList.add('ready'); return; }
      if (scriptState === 3 || Date.now() - t0 > 5000) { vv.classList.add('nofb'); return; }
      setTimeout(chk, 300);
    })();
  }
  function open(a) {
    if (!vv) build();
    cur = { lab: a.dataset.lab || a.textContent, s: a.dataset.s, e: a.dataset.e || '', path: a.dataset.path, ly: a.dataset.ly || '' };
    vv.classList.add('open'); doc.documentElement.style.overflow = 'hidden';
    render(); vv.querySelector('.vv-x').focus();
  }
  function close() { vv.classList.remove('open'); doc.documentElement.style.overflow = ''; if (cur && cur.back) cur.back.focus(); }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest('a.vs'); if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;   // permitir abrir en pestaña nueva
    e.preventDefault(); open(a); cur.back = a;
  });

  // ---------- animaciones de entrada
  var rv = doc.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && rv.length) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: .06 });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(function (el) { el.classList.add('in'); });
})();
