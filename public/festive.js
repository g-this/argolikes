/* Festive snow + New Year greeting. Turns itself off from 6 Jan 2027 (Athens time). */
(function () {
  var END = Date.parse('2027-01-06T00:00:00+02:00');
  if (Date.now() >= END) return;
  var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var en = (document.documentElement.lang || 'el').slice(0, 2) === 'en';
  var dismissed = false;
  try { dismissed = !!sessionStorage.getItem('festive-off'); } catch (e) {}

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) for (var k in css) n.style[k] = css[k];
    if (text) n.textContent = text;
    return n;
  }
  function anim(n, frames, opt) { if (!RM && n.animate) return n.animate(frames, opt); }

  function start() {
    if (document.getElementById('festive-snow')) return;
    var c = el('canvas', { position: 'fixed', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '40' });
    c.id = 'festive-snow'; c.setAttribute('aria-hidden', 'true');
    var x = c.getContext('2d'), w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), f = [], sp = [], raf = 0;

    function size() {
      w = innerWidth; h = innerHeight; c.width = w * dpr; c.height = h * dpr;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.round(Math.min(90, Math.max(30, w / 14)));
      while (f.length < n) f.push(flake(true));
      f.length = n;
    }
    function flake(any) { return { x: Math.random() * w, y: any ? Math.random() * h : -10, r: 1 + Math.random() * 2.4, v: 0.4 + Math.random() * 0.9, p: Math.random() * 6.28 }; }
    function burst(bx, by) {
      var cols = ['#ffd84a', '#ffffff', '#9fd8ff', '#ff7a90'];
      for (var i = 0; i < 46; i++) {
        var a = Math.random() * 6.2832, s = 1 + Math.random() * 3.4;
        sp.push({ x: bx, y: by, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, col: cols[i % 4] });
      }
    }
    function tick() {
      x.clearRect(0, 0, w, h);
      x.shadowColor = 'rgba(11,11,26,.35)'; x.shadowBlur = 2; x.fillStyle = 'rgba(255,255,255,.9)';
      for (var i = 0; i < f.length; i++) {
        var p = f[i]; p.y += p.v; p.p += 0.012; p.x += Math.sin(p.p) * 0.35;
        if (p.y > h + 10) f[i] = flake(false);
        x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.2832); x.fill();
      }
      x.shadowBlur = 0;
      for (var j = sp.length - 1; j >= 0; j--) {
        var q = sp[j]; q.x += q.vx; q.y += q.vy; q.vy += 0.04; q.vx *= 0.985; q.l -= 0.014;
        if (q.l <= 0) { sp.splice(j, 1); continue; }
        x.globalAlpha = q.l; x.fillStyle = q.col; x.fillRect(q.x, q.y, 3, 3);
      }
      x.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    }
    function run() { if (!raf) raf = requestAnimationFrame(tick); }
    function stop() { cancelAnimationFrame(raf); raf = 0; }

    if (!RM) {
      document.body.appendChild(c);
      size(); run();
      addEventListener('resize', size);
      document.addEventListener('visibilitychange', function () { document.hidden ? stop() : run(); });
    }

    var card = null;
    if (!dismissed) {
      card = el('div', {
        position: 'fixed', top: '50%', left: '50%', zIndex: '60', width: 'min(88vw,380px)', boxSizing: 'border-box',
        transform: 'translate(-50%,-50%)', textAlign: 'center', padding: '26px 16px 22px', cursor: 'pointer',
        background: 'linear-gradient(160deg,#0B0B1A 0%,#241a6b 100%)', color: '#fff',
        border: '3px solid #fff', borderRadius: '22px', boxShadow: '0 0 0 4px #ffd84a, 0 18px 50px rgba(0,0,0,.5)',
        fontFamily: 'system-ui,sans-serif', userSelect: 'none'
      });
      card.setAttribute('role', 'status');
      var top = el('div', { display: 'flex', justifyContent: 'center', gap: '14px', fontSize: '22px', color: '#9fd8ff' });
      var flakes = ['\u2744', '\u2726', '\u2744'].map(function (s, i) {
        var n = el('span', { display: 'inline-block' }, s); n.setAttribute('aria-hidden', 'true');
        anim(n, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(' + (i === 1 ? -360 : 360) + 'deg)' }], { duration: 6000 + i * 1500, iterations: Infinity });
        top.appendChild(n); return n;
      });
      var l1 = el('div', { fontSize: '30px', fontWeight: '800', margin: '8px 0 2px', letterSpacing: '-.5px' }, en ? 'Happy New Year' : '\u039a\u03b1\u03bb\u03ae \u03c7\u03c1\u03bf\u03bd\u03b9\u03ac');
      var yr = el('div', { fontSize: '84px', fontWeight: '900', lineHeight: '1', letterSpacing: '2px', display: 'flex', justifyContent: 'center' });
      '2027'.split('').forEach(function (d, i) {
        var s = el('span', { display: 'inline-block', color: '#ffd84a', backgroundImage: 'linear-gradient(180deg,#fff7c2,#ffb800)', webkitBackgroundClip: 'text', backgroundClip: 'text', webkitTextFillColor: 'transparent' }, d);
        anim(s, [{ transform: 'translateY(40px) scale(.6)', opacity: 0 }, { transform: 'translateY(0) scale(1)', opacity: 1 }], { duration: 700, delay: 350 + i * 180, easing: 'cubic-bezier(.2,.9,.3,1.3)', fill: 'backwards' });
        anim(s, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.5)' }, { filter: 'brightness(1)' }], { duration: 2200, delay: 1800 + i * 250, iterations: Infinity });
        yr.appendChild(s);
      });
      var q = el('button', { position: 'absolute', top: '4px', right: '4px', minWidth: '44px', minHeight: '44px', background: 'none', border: '0', color: '#fff', font: '700 24px/1 system-ui,sans-serif', cursor: 'pointer' }, '\u00d7');
      q.type = 'button'; q.setAttribute('aria-label', en ? 'Close' : '\u039a\u03bb\u03b5\u03af\u03c3\u03b9\u03bc\u03bf');
      card.appendChild(top); card.appendChild(l1); card.appendChild(yr); card.appendChild(q);
      var closing = false;
      var close = function () {
        if (closing) return; closing = true; dismissed = true;
        try { sessionStorage.setItem('festive-off', '1'); } catch (e) {}
        var a = anim(card, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'forwards' });
        setTimeout(function () { card.remove(); }, a ? 520 : 0);
      };
      card.onclick = close;
      document.body.appendChild(card);
      anim(card, [{ opacity: 0, transform: 'translate(-50%,-46%) scale(.92)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], { duration: 600, easing: 'ease-out' });
      setTimeout(close, 4500);
      if (!RM) [500, 1300, 2100, 3200].forEach(function (t, i) {
        setTimeout(function () { burst(w * (0.2 + 0.6 * Math.random()), h * (0.15 + 0.25 * Math.random())); }, t);
      });
    }

    /* small animated badge next to the logo, stays until END */
    var badge = el('span', {
      display: 'inline-flex', alignItems: 'center', gap: '2px', margin: '0 0 0 8px', padding: '1px 6px', flex: '0 0 auto',
      font: '800 11px/1.3 system-ui,sans-serif', color: '#0B0B1A', background: 'linear-gradient(180deg,#fff7c2,#ffb800)',
      border: '2px solid #0B0B1A', borderRadius: '999px', whiteSpace: 'nowrap', verticalAlign: 'middle', pointerEvents: 'none'
    });
    badge.id = 'festive-badge'; badge.setAttribute('aria-hidden', 'true');
    var bf = el('span', { display: 'inline-block' }, '\u2744'); badge.appendChild(bf); badge.appendChild(document.createTextNode('2027'));
    anim(bf, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 5000, iterations: Infinity });
    anim(badge, [{ boxShadow: '0 0 0 0 rgba(255,216,74,.9)' }, { boxShadow: '0 0 0 6px rgba(255,216,74,0)' }], { duration: 1800, iterations: Infinity });
    function place() {
      var a = document.querySelector('.brand-link, a.brand, a.logo');
      if (!a) return;
      var t = a.querySelector('.brand-text') || a, nm = a.querySelector('.brand-name, .wm') || a;
      var nx = a.nextElementSibling, room = nx ? nx.getBoundingClientRect().left - nm.getBoundingClientRect().right : 999;
      /* room beside the name -> next to the logo; otherwise a small row under the name */
      var side = badge.parentNode === a ? room + badge.offsetWidth >= 90 : room >= 90;
      var host = side ? a : t;
      if (badge.parentNode !== host) { host.appendChild(badge); badge.style.margin = side ? '0 0 0 8px' : '3px 0 0'; badge.style.alignSelf = side ? '' : 'flex-start'; badge.style.justifySelf = side ? '' : 'start'; }
    }
    place(); setInterval(place, 1500);

    /* frameworks that hydrate the page can drop nodes added to <body>: put them back */
    new MutationObserver(function () {
      place();
      if (!RM && !c.isConnected) document.body.appendChild(c);
      if (card && !dismissed && !card.isConnected) document.body.appendChild(card);
    }).observe(document.body, { childList: true });
  }

  function go() { setTimeout(start, 700); }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();
