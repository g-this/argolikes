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
  var lang = (document.documentElement.lang || 'el').slice(0, 2);
  var b = document.createElement('div');
  b.setAttribute('role', 'status');
  var t = document.createElement('span');
  t.textContent = lang === 'en' ? 'Happy New Year 2027!' : 'Καλή χρονιά 2027!';
  var q = document.createElement('button');
  q.type = 'button'; q.textContent = '×';
  q.setAttribute('aria-label', lang === 'en' ? 'Close' : 'Κλείσιμο');
  var bs = b.style;
  bs.position = 'fixed'; bs.left = '12px'; bs.bottom = '12px'; bs.zIndex = '41';
  bs.display = 'flex'; bs.alignItems = 'center'; bs.gap = '4px';
  bs.background = '#0B0B1A'; bs.color = '#fff'; bs.border = '2px solid #fff';
  bs.padding = '0 0 0 12px'; bs.font = '700 13px/1 system-ui,sans-serif'; bs.borderRadius = '999px';
  bs.boxShadow = '0 2px 10px rgba(0,0,0,.35)';
  var qs = q.style;
  qs.minWidth = '44px'; qs.minHeight = '44px'; qs.background = 'none'; qs.border = '0';
  qs.color = '#fff'; qs.font = '700 20px/1 system-ui,sans-serif'; qs.cursor = 'pointer';
  q.onclick = function () {
    b.remove();
    try { sessionStorage.setItem('festive-off', '1'); } catch (e) {}
  };
  b.appendChild(t); b.appendChild(q);
  document.body.appendChild(b);
})();
