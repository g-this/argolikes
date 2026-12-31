/* Festive snow + greeting. Turns itself off from 6 Jan 2027 (Athens time). */
(function () {
  var END = Date.parse('2027-01-06T00:00:00+02:00');
  if (Date.now() >= END) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (document.getElementById('festive-snow')) return;

  var c = document.createElement('canvas');
  c.id = 'festive-snow';
  c.setAttribute('aria-hidden', 'true');
  var s = c.style;
  s.position = 'fixed'; s.left = '0'; s.top = '0'; s.width = '100%'; s.height = '100%';
  s.pointerEvents = 'none'; s.zIndex = '40';
  document.body.appendChild(c);
  var x = c.getContext('2d'), w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), f = [], raf = 0;

  function size() {
    w = innerWidth; h = innerHeight;
    c.width = w * dpr; c.height = h * dpr;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(90, Math.max(30, w / 14)));
    while (f.length < n) f.push(flake(true));
    f.length = n;
  }
  function flake(any) {
    return { x: Math.random() * w, y: any ? Math.random() * h : -10, r: 1 + Math.random() * 2.4, v: 0.4 + Math.random() * 0.9, p: Math.random() * 6.28 };
  }
  function tick() {
    x.clearRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.9)';
    x.shadowColor = 'rgba(11,11,26,.35)'; x.shadowBlur = 2;
    for (var i = 0; i < f.length; i++) {
      var p = f[i];
      p.y += p.v; p.p += 0.012; p.x += Math.sin(p.p) * 0.35;
      if (p.y > h + 10) f[i] = flake(false);
      x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.2832); x.fill();
    }
    raf = requestAnimationFrame(tick);
  }
  function run() { if (!raf) raf = requestAnimationFrame(tick); }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  size(); run();
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : run(); });

  try { if (sessionStorage.getItem('festive-off')) return; } catch (e) {}
  var en = (document.documentElement.lang || 'el').slice(0, 2) === 'en';
  var b = document.createElement('div');
  b.setAttribute('role', 'status');
  var bs = b.style;
  bs.position = 'fixed'; bs.top = '12px'; bs.left = '50%'; bs.zIndex = '60';
  bs.transform = 'translateX(-50%)'; bs.maxWidth = 'calc(100vw - 24px)';
  bs.display = 'flex'; bs.alignItems = 'center'; bs.gap = '10px';
  bs.padding = '0 4px 0 16px'; bs.borderRadius = '999px';
  bs.background = 'linear-gradient(135deg,#0B0B1A,#1d1a4d)'; bs.color = '#fff';
  bs.border = '2px solid rgba(255,255,255,.85)'; bs.boxShadow = '0 6px 22px rgba(0,0,0,.35)';
  bs.font = '700 14px/1 system-ui,sans-serif'; bs.whiteSpace = 'nowrap';
  bs.opacity = '0'; bs.transition = 'opacity .6s ease';
  var ic = document.createElement('span');
  ic.textContent = '\u2744'; ic.setAttribute('aria-hidden', 'true');
  ic.style.color = '#9fd8ff'; ic.style.fontSize = '18px';
  var t = document.createElement('span');
  t.appendChild(document.createTextNode(en ? 'Happy New Year ' : '\u039a\u03b1\u03bb\u03ae \u03c7\u03c1\u03bf\u03bd\u03b9\u03ac '));
  var y = document.createElement('span');
  y.textContent = '2027'; y.style.color = '#ffd84a';
  t.appendChild(y);
  var q = document.createElement('button');
  q.type = 'button'; q.textContent = '\u00d7';
  q.setAttribute('aria-label', en ? 'Close' : '\u039a\u03bb\u03b5\u03af\u03c3\u03b9\u03bc\u03bf');
  var qs = q.style;
  qs.minWidth = '44px'; qs.minHeight = '44px'; qs.background = 'none'; qs.border = '0';
  qs.color = '#fff'; qs.font = '700 22px/1 system-ui,sans-serif'; qs.cursor = 'pointer';
  function close() {
    bs.opacity = '0';
    setTimeout(function () { b.remove(); }, 650);
    try { sessionStorage.setItem('festive-off', '1'); } catch (e) {}
  }
  q.onclick = close;
  b.appendChild(ic); b.appendChild(t); b.appendChild(q);
  document.body.appendChild(b);
  requestAnimationFrame(function () { requestAnimationFrame(function () { bs.opacity = '1'; }); });
  setTimeout(close, 9000);
})();
