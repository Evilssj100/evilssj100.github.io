/* Mensajero site script. No libraries, no build step.
   Every feature starts on its own, so one failing never stops the rest. */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement, win = window;
  var $ = function (sel, el) { return (el || doc).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); };
  var hasIO = 'IntersectionObserver' in win;

  var store = {
    get: function (k, area) { try { return (area || localStorage).getItem(k); } catch (e) { return null; } },
    set: function (k, v, area) { try { (area || localStorage).setItem(k, v); } catch (e) { /* private mode */ } },
    del: function (k, area) { try { (area || localStorage).removeItem(k); } catch (e) { /* private mode */ } }
  };
  var session = (function () { try { return win.sessionStorage; } catch (e) { return null; } })();

  function lang() { return root.lang === 'es' ? 'es' : 'en'; }
  function still() { return root.classList.contains('still'); }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function media(q) { return !!(win.matchMedia && win.matchMedia(q).matches); }
  function safe(name, fn) {
    try { return fn(); } catch (e) { if (win.console) console.error('[site] ' + name + ' failed', e); }
  }

  var listeners = {};
  function on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); }
  function emit(evt, data) { (listeners[evt] || []).forEach(function (fn) { safe(evt, function () { fn(data); }); }); }

  /* ---------- language ---------- */
  function applyLang(l, byUser) {
    root.lang = l;
    if (byUser) store.set('lang', l);
    var title = root.getAttribute('data-title-' + l);
    if (title) doc.title = title;
    $$('[data-lang-btn]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang-btn') === l));
    });
    $$('[data-' + l + '-placeholder]').forEach(function (el) {
      el.placeholder = el.getAttribute('data-' + l + '-placeholder');
    });
    $$('[data-' + l + '-aria]').forEach(function (el) {
      var v = el.getAttribute('data-' + l + '-aria');
      el.setAttribute('aria-label', v);
      if (el.hasAttribute('title')) el.title = v;
    });
    $$('input[type=hidden][name=lang]').forEach(function (el) { el.value = l; });
    emit('lang', l);
  }
  safe('language', function () {
    $$('[data-lang-btn]').forEach(function (b) {
      b.addEventListener('click', function () { applyLang(b.getAttribute('data-lang-btn'), true); });
    });
  });

  /* ---------- motion: one switch rests every animation on the page ---------- */
  function labelMotion() {
    var off = still(), es = lang() === 'es';
    var label = off ? (es ? 'Activar animaciones' : 'Play animations') : (es ? 'Pausar animaciones' : 'Pause animations');
    $$('[data-motion]').forEach(function (b) {
      if (b.hasAttribute('aria-label')) { b.setAttribute('aria-label', label); b.title = label; }
    });
  }
  safe('motion', function () {
    $$('[data-motion]').forEach(function (b) {
      b.addEventListener('click', function () {
        var off = !still();
        root.classList.toggle('still', off);
        store.set('motion', off ? 'off' : 'on');
        labelMotion();
        emit('motion', !off);
      });
    });
    on('lang', labelMotion);
  });

  /* ---------- navigation ---------- */
  safe('nav', function () {
    var nav = $('[data-nav]');
    if (!nav) return;
    var onScroll = function () { nav.classList.toggle('is-scrolled', win.scrollY > 24); };
    win.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    var menu = $('[data-menu]', nav), sheet = $('#nav-sheet');
    if (!menu || !sheet) return;
    var setMenu = function (open) {
      sheet.hidden = !open;
      menu.setAttribute('aria-expanded', String(open));
    };
    menu.addEventListener('click', function () { setMenu(sheet.hidden); });
    sheet.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); menu.focus(); }
    });
    doc.addEventListener('click', function (e) { if (!sheet.hidden && !nav.contains(e.target)) setMenu(false); });
    win.addEventListener('resize', function () { if (win.innerWidth > 900 && !sheet.hidden) setMenu(false); });
  });

  /* ---------- reveal on scroll, resting visuals, counters ---------- */
  safe('reveal', function () {
    var els = $$('.reveal');
    if (!hasIO) { els.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
    els.forEach(function (el) { io.observe(el); });
  });

  safe('live visuals', function () {
    var els = $$('[data-live]');
    if (!hasIO) { els.forEach(function (el) { el.classList.add('live'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.target.classList.toggle('live', en.isIntersecting); });
    }, { rootMargin: '60px 0px' });
    els.forEach(function (el) { io.observe(el); });
  });

  safe('counters', function () {
    var els = $$('[data-count]');
    if (!els.length || !hasIO) return;
    function run(el) {
      var end = parseFloat(el.getAttribute('data-count')), pre = el.getAttribute('data-prefix') || '';
      if (isNaN(end) || still()) return;
      var fmt = function (v) { return pre + Math.round(v).toLocaleString('en-US'); };
      var w = el.getBoundingClientRect().width, t0 = null, dur = 1500;
      el.style.display = 'inline-block';
      el.style.minWidth = w + 'px';
      el.style.textAlign = 'right';
      el.textContent = fmt(0);
      (function step(ts) {
        if (t0 === null) t0 = ts;
        var p = Math.min(1, (ts - t0) / dur), eased = 1 - Math.pow(1 - p, 4);
        el.textContent = fmt(end * eased);
        if (p < 1) requestAnimationFrame(step);
        else { el.style.minWidth = ''; el.style.textAlign = ''; }
      })(performance.now());
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); run(en.target); } });
    }, { threshold: 0.7 });
    els.forEach(function (el) { io.observe(el); });
  });

  /* ---------- spotlight that follows the pointer ---------- */
  safe('spotlight', function () {
    if (!media('(hover: hover)')) return;
    $$('.spot').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  });

  /* ---------- hero: a field of dots that ripples when something happens ---------- */
  var field = safe('field', function () {
    var cv = $('[data-field]');
    if (!cv || !cv.getContext) return null;
    var hero = cv.parentNode, ctx = cv.getContext('2d');
    var W = 0, H = 0, gap = 26, cols = 0, rows = 0, ox = 0, oy = 0;
    var ripples = [], ptr = { x: 0, y: 0, on: false };
    var raf = 0, inView = true, t0 = performance.now(), frameNo = 0;
    var LEVELS = 12, buckets = [];
    for (var b = 0; b < LEVELS; b++) buckets.push([]);
    var lowPower = media('(pointer: coarse)') || win.innerWidth < 760;

    function draw(now) {
      var t = (now - t0) / 1000, anim = !still(), i, j, k;
      ctx.clearRect(0, 0, W, H);
      for (i = 0; i < LEVELS; i++) buckets[i].length = 0;
      for (k = ripples.length - 1; k >= 0; k--) if (now - ripples[k].t > ripples[k].life) ripples.splice(k, 1);

      for (j = 0; j < rows; j++) {
        var y0 = oy + j * gap;
        for (i = 0; i < cols; i++) {
          var x0 = ox + i * gap, x = x0, y = y0, a = 0.11, s = 1;
          if (anim) {
            a += 0.05 * Math.sin(x0 * 0.011 + y0 * 0.017 - t * 0.9) + 0.03 * Math.sin(x0 * 0.021 - y0 * 0.008 + t * 0.6);
            for (k = 0; k < ripples.length; k++) {
              var rp = ripples[k], age = now - rp.t, dx = x0 - rp.x, dy = y0 - rp.y;
              var d = Math.sqrt(dx * dx + dy * dy) || 1, off = d - age * rp.speed;
              if (off > -80 && off < 80) {
                var w = Math.exp(-(off * off) / 1100) * (1 - age / rp.life) * rp.power;
                a += 0.8 * w; s += 1.2 * w; x += dx / d * 6 * w; y += dy / d * 6 * w;
              }
            }
            if (ptr.on) {
              var px = x0 - ptr.x, py = y0 - ptr.y, pd = px * px + py * py;
              if (pd < 28900) { var pw = 1 - Math.sqrt(pd) / 170; a += 0.55 * pw * pw; s += 0.9 * pw * pw; }
            }
          }
          if (a < 0.03) continue;
          var lvl = Math.min(LEVELS - 1, (Math.min(a, 1) * LEVELS) | 0);
          buckets[lvl].push(x, y, s);
        }
      }
      for (i = 0; i < LEVELS; i++) {
        var arr = buckets[i];
        if (!arr.length) continue;
        ctx.fillStyle = 'rgba(255,255,255,' + ((i + 0.6) / LEVELS).toFixed(3) + ')';
        ctx.beginPath();
        for (k = 0; k < arr.length; k += 3) {
          var r = 1.05 * arr[k + 2];
          ctx.moveTo(arr[k] + r, arr[k + 1]);
          ctx.arc(arr[k], arr[k + 1], r, 0, 6.2832);
        }
        ctx.fill();
      }
    }

    function frame(now) {
      raf = 0;
      if (!inView || doc.hidden || still()) return;
      frameNo++;
      if (!lowPower || frameNo % 2 === 0 || ripples.length) draw(now);
      raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf && inView && !doc.hidden && !still()) raf = requestAnimationFrame(frame); }

    function size() {
      var r = hero.getBoundingClientRect(), dpr = Math.min(win.devicePixelRatio || 1, 2);
      W = Math.round(r.width); H = Math.round(r.height);
      if (!W || !H) return;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gap = W < 700 ? 22 : 26;
      cols = Math.ceil(W / gap) + 1; rows = Math.ceil(H / gap) + 1;
      ox = (W - (cols - 1) * gap) / 2; oy = (H - (rows - 1) * gap) / 2;
      draw(performance.now());
    }

    if ('ResizeObserver' in win) new ResizeObserver(size).observe(hero);
    else win.addEventListener('resize', size);
    size();

    if (hasIO) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; start(); }).observe(hero);
    doc.addEventListener('visibilitychange', start);
    on('motion', function (playing) { if (playing) start(); else draw(performance.now()); });

    if (media('(hover: hover)')) {
      hero.addEventListener('pointermove', function (e) {
        var r = cv.getBoundingClientRect();
        ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true;
      });
      hero.addEventListener('pointerleave', function () { ptr.on = false; });
    }
    start();

    return {
      ripple: function (clientX, clientY, power) {
        if (still()) return;
        var r = cv.getBoundingClientRect();
        if (ripples.length > 5) ripples.shift();
        ripples.push({ x: clientX - r.left, y: clientY - r.top, t: performance.now(), speed: 0.34, life: 2600, power: power || 1 });
        start();
      }
    };
  });

  /* ---------- hero: the phone tells the story, then answers questions ---------- */
  var demo = safe('demo', function () {
    var stage = $('[data-stage]'), phone = $('[data-phone]');
    if (!stage || !phone) return null;
    var log = $('[data-log]', phone), chipsBox = $('[data-chips]', phone);
    var form = $('[data-demo-form]', phone), input = form && $('input', form);
    var chipCta = $('[data-chip-cta]', phone);
    var kind = phone.getAttribute('data-demo') === 'live' ? 'live' : 'sim';
    var endpoint = phone.getAttribute('data-endpoint') || '';
    var scripts = {};
    $$('.script', log).forEach(function (s) {
      scripts[s.getAttribute('data-script')] = $$('.msg', s).map(function (m) {
        return { cls: m.className, text: m.textContent };
      });
    });
    if (!scripts.en || !scripts.es) return null;

    var conv = lang();              // the language the example caller writes in
    var mode = 'example';           // example | sim | live | sample
    var timers = [], interacted = false, busy = false, asked = 0, offlineAt = 0, inView = false, started = false;
    var BEATS = ['call', 'press', 'sent', 'alert'];

    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function stopTimers() { timers.forEach(clearTimeout); timers = []; }
    function beat(name, show) {
      $$('[data-beat="' + name + '"]', stage).forEach(function (el) { el.classList.toggle('on', show); });
    }
    function ripple(power) {
      if (!field) return;
      var r = phone.getBoundingClientRect();
      field.ripple(r.left + r.width / 2, r.top + r.height * 0.42, power);
    }
    function toBottom() {
      if (still() || !log.scrollTo) log.scrollTop = log.scrollHeight;
      else log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' });
    }
    function add(cls, text, pop) {
      var p = doc.createElement('p');
      p.className = cls + (pop && !still() ? ' pop' : '');
      p.textContent = text;
      log.appendChild(p);
      toBottom();
      return p;
    }
    function typing() {
      var p = doc.createElement('p');
      p.className = 'msg msg--in msg--typing pop';
      p.setAttribute('aria-hidden', 'true');
      p.innerHTML = '<i></i><i></i><i></i>';
      log.appendChild(p);
      toBottom();
      return p;
    }
    function drop(el) { if (el && el.parentNode) el.parentNode.removeChild(el); }
    function setMode(m) { mode = m; phone.setAttribute('data-mode', m); }
    function setConv(l) {
      conv = l === 'es' ? 'es' : 'en';
      stage.setAttribute('data-conv', conv);
      $$('[data-conv-btn]', stage).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-conv-btn') === conv));
      });
      $$('.chip[data-q-en]', chipsBox).forEach(function (c) { c.textContent = c.getAttribute('data-q-' + conv); });
    }
    function resetAsk() {
      asked = 0;
      $$('.chip', chipsBox).forEach(function (c) { c.classList.remove('is-used'); });
      if (chipCta) chipCta.hidden = true;
    }

    /* The whole example at once: used when motion rests and when a visitor jumps in early. */
    function showFinal() {
      stopTimers();
      phone.setAttribute('data-scene', 'thread');
      phone.setAttribute('data-call', 'pressed');
      log.textContent = '';
      scripts[conv].forEach(function (m) { add(m.cls, m.text, false); });
      BEATS.forEach(function (b) { beat(b, true); });
      phone.classList.add('is-ready');
      log.scrollTop = log.scrollHeight;
    }

    function play() {
      stopTimers();
      started = true;
      setMode('example');
      resetAsk();
      log.setAttribute('aria-live', 'off');
      phone.classList.remove('is-ready', 'is-inviting');
      BEATS.forEach(function (b) { beat(b, false); });
      log.textContent = '';
      phone.setAttribute('data-scene', 'call');
      phone.setAttribute('data-call', 'ringing');

      var s = scripts[conv], t = 0;
      at(t += 400, function () { beat('call', true); ripple(1); });
      at(t += 1300, function () { phone.setAttribute('data-call', 'ivr'); });
      at(t += 2100, function () { phone.setAttribute('data-call', 'pressed'); beat('press', true); ripple(0.8); });
      at(t += 900, function () { phone.setAttribute('data-scene', 'thread'); add(s[0].cls, s[0].text, true); });
      t += 500;
      s.slice(1).forEach(function (m, idx) {
        if (m.cls.indexOf('msg--in') > -1) {
          var dots;
          at(t, function () { dots = typing(); });
          t += 650 + Math.min(900, m.text.length * 7);
          at(t, function () {
            drop(dots);
            add(m.cls, m.text, true);
            if (idx === 0) { beat('sent', true); ripple(0.9); }
          });
          t += 1200;
        } else {
          at(t, function () { add(m.cls, m.text, true); });
          t += 800;
        }
      });
      at(t += 200, function () { beat('alert', true); ripple(1.2); });
      at(t += 1300, function () {
        phone.classList.add('is-ready', 'is-inviting');
        loopLater();
      });
    }

    /* While nobody has touched the demo, the story replays, alternating the caller's language. */
    function loopLater() {
      at(9000, function () {
        if (interacted || still()) return;
        if (!inView || doc.hidden) { loopLater(); return; }
        setConv(conv === 'en' ? 'es' : 'en');
        play();
      });
    }

    function restart() {
      interacted = false;
      if (still()) { setMode('example'); resetAsk(); showFinal(); }
      else play();
    }

    /* ---- the visitor asks something ---- */
    var RULES = [
      [/botox/i, 'Botox is $12 per unit and consultations are free. Want me to note a day and time for you?', 'El Botox cuesta $12 por unidad y la consulta es gratis. ¿Le anoto un día y una hora?'],
      [/fill|lip|labio|relleno/i, 'Lip filler starts at $550 and the consultation is free. What day works best for you?', 'El relleno de labios empieza en $550 y la consulta es gratis. ¿Qué día le queda mejor?'],
      [/hydra|facial/i, 'A HydraFacial is $199. Would you like me to note a day and time?', 'El HydraFacial cuesta $199. ¿Le anoto un día y una hora?'],
      [/laser|l[aá]ser|depila|hair removal/i, 'Laser hair removal packages start at $300. The team can go over the options in a free consultation.', 'Los paquetes de depilación láser empiezan en $300. El equipo le explica las opciones en una consulta gratis.'],
      [/park|parqueo|estaciona/i, "Yes, there's garage parking and we validate it.", 'Sí, hay parqueo en el garaje y lo validamos.'],
      [/where|address|located|direcci[oó]n|d[oó]nde|ubica/i, "We're in Brickell, Miami.", 'Estamos en Brickell, Miami.'],
      [/hour|open|close|saturday|sunday|horario|abren|abierto|cierran|s[aá]bado|domingo/i, "We're open Monday to Saturday, 10am to 7pm, and closed Sunday.", 'Abrimos de lunes a sábado, de 10am a 7pm, y cerramos los domingos.'],
      [/human|person|robot|\bbot\b|\bai\b|real|persona|humano/i, "I'm the automated assistant for Brickell Glow Med Spa. I can answer questions and take your details, and the team will follow up with you.", 'Soy el asistente automático de Brickell Glow Med Spa. Puedo responder sus preguntas y tomar sus datos, y el equipo le da seguimiento.'],
      [/book|appointment|schedule|available|opening|cita|agendar|reserv|turno|disponib|\d\s?(am|pm)\b/i, "I've noted that. The team will confirm your appointment shortly. Can I get your name?", 'Anotado. El equipo le confirma su cita en breve. ¿Me dice su nombre?'],
      [/price|cost|how much|precio|cu[aá]nto|cuesta/i, 'Botox is $12 per unit, lip filler starts at $550 and a HydraFacial is $199. Consultations are free.', 'El Botox cuesta $12 por unidad, el relleno de labios empieza en $550 y el HydraFacial cuesta $199. La consulta es gratis.']
    ];
    var SPANISH = /[¿¡áéíóúñ]|\b(hola|buenas|gracias|quiero|quisiera|puedo|tienen|hacen|abren|cu[aá]nto|precio|cita|d[oó]nde|para|por favor|ma[nñ]ana|hoy|jueves|viernes|lunes|martes|mi[eé]rcoles)\b/i;

    function canned(text, chip) {
      if (chip) return chip.getAttribute('data-a-' + conv);
      var es = SPANISH.test(text);
      for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(text)) return RULES[i][es ? 2 : 1];
      return es ? 'Gracias. Le paso su mensaje al equipo y le confirman en breve. ¿Qué día y hora le queda mejor?'
                : "Thanks! I'll pass that to the team and they'll confirm shortly. What day and time works best for you?";
    }
    function history() {
      return $$('.msg--in:not(.msg--typing), .msg--out', log).map(function (m) {
        return { role: m.classList.contains('msg--out') ? 'user' : 'assistant', content: m.textContent };
      });
    }
    function post(hist) {
      var ctl = 'AbortController' in win ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
      return fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ history: hist }), signal: ctl ? ctl.signal : undefined
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (d) {
        clearTimeout(to);
        if (!d || typeof d.reply !== 'string' || !d.reply) throw new Error('empty reply');
        return d;
      }, function (e) { clearTimeout(to); throw e; });
    }

    function ask(text, chip) {
      if (busy || !text) return;
      if (mode === 'example') {            // first touch: the story stops and the visitor takes over
        interacted = true;
        showFinal();
        log.setAttribute('aria-live', 'polite');
        setMode(kind === 'live' ? 'live' : 'sim');
      }
      busy = true;
      phone.classList.remove('is-inviting');
      add('msg msg--out', text, true);
      ripple(0.6);
      if (chip) chip.classList.add('is-used');
      asked++;
      var dots = typing(), t0 = Date.now();

      function answer(reply, newMode, note) {
        setTimeout(function () {
          drop(dots);
          if (newMode) setMode(newMode);
          if (note) add('msg msg--sys', note, false);
          add('msg msg--in', reply, true);
          ripple(0.8);
          busy = false;
          if (chipCta && asked >= 2) chipCta.hidden = false;
        }, Math.max(0, 900 - (Date.now() - t0)));
      }

      if (kind === 'live' && endpoint && win.fetch && Date.now() - offlineAt > 30000) {
        post(history()).then(function (d) {
          answer(d.reply, d.ai === false ? 'sample' : 'live');
        }, function () {
          var first = !offlineAt;
          offlineAt = Date.now();
          answer(canned(text, chip), 'sample', first ? (lang() === 'es'
            ? 'El asistente en vivo no está disponible. Estas son respuestas de muestra.'
            : 'The live assistant is unavailable right now. These are sample replies.') : '');
        });
      } else {
        answer(canned(text, chip), kind === 'live' ? 'sample' : 'sim');
      }
    }

    chipsBox.addEventListener('click', function (e) {
      var c = e.target.closest('.chip[data-q-en]');
      if (c) ask(c.getAttribute('data-q-' + conv), c);
    });
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = input.value.trim();
        if (!v || busy) return;
        input.value = '';
        ask(v.slice(0, 300), null);
      });
    }
    $$('[data-conv-btn]', stage).forEach(function (b) {
      b.addEventListener('click', function () { setConv(b.getAttribute('data-conv-btn')); restart(); });
    });
    $$('[data-replay]', stage).forEach(function (b) { b.addEventListener('click', restart); });

    on('motion', function (playing) {
      if (playing) { if (!interacted) play(); }
      else if (mode === 'example') showFinal();
      else stopTimers();
    });
    on('lang', function (l) {
      if (!started || interacted) return;
      setConv(l);
      restart();
    });

    $$('[data-focus-demo]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        stage.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' });
        if (mode === 'example' && !phone.classList.contains('is-ready')) { interacted = true; showFinal(); }
        phone.classList.add('is-inviting');
        var target = input || $('.chip', chipsBox);
        if (target) setTimeout(function () { target.focus({ preventScroll: true }); }, still() ? 0 : 600);
      });
    });

    /* 3D tilt on large screens with a mouse. The phone straightens while it is being used. */
    if (media('(hover: hover) and (min-width: 1081px)')) {
      stage.addEventListener('pointermove', function (e) {
        if (still()) return;
        var r = phone.getBoundingClientRect();
        var dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 320));
        var dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 380));
        phone.style.setProperty('--ry', (-9 + dx * 7).toFixed(2) + 'deg');
        phone.style.setProperty('--rx', (3 - dy * 5).toFixed(2) + 'deg');
      });
      stage.addEventListener('pointerleave', function () {
        phone.style.removeProperty('--ry');
        phone.style.removeProperty('--rx');
      });
      var screen = $('.phone__screen', phone);
      screen.addEventListener('pointerenter', function () { phone.classList.add('is-flat'); });
      screen.addEventListener('pointerleave', function () {
        if (!phone.contains(doc.activeElement)) phone.classList.remove('is-flat');
      });
      phone.addEventListener('focusin', function () { phone.classList.add('is-flat'); });
      phone.addEventListener('focusout', function () {
        if (!screen.matches(':hover')) phone.classList.remove('is-flat');
      });
    }

    /* start: wait until the phone is on screen, so nobody misses the opening */
    setConv(conv);
    if (still() || !hasIO) { started = true; showFinal(); }
    else {
      phone.setAttribute('data-scene', 'call');
      phone.setAttribute('data-call', 'ringing');
      log.textContent = '';
      new IntersectionObserver(function (es) {
        inView = es[0].isIntersecting;
        if (inView && !started && !still()) play();
      }, { threshold: 0.3 }).observe(phone);
    }
    return { restart: restart };
  });

  /* ---------- estimate shared by the calculator and the application form ---------- */
  var WEEKS = 4.33;
  function estimate(calls, sale, ratePct) {
    var booked = Math.max(0, calls) * WEEKS * (Math.max(0, ratePct) / 100);
    return { booked: booked, revenue: Math.round(booked * Math.max(0, sale)) };
  }

  safe('calculator', function () {
    var box = $('[data-calc]');
    if (!box) return;
    var fee = parseFloat(box.getAttribute('data-fee')) || 197;
    var calls = $('#calls'), sale = $('#sale'), rate = $('#rate');
    var liveEl = $('[data-calc-live]', box), liveTimer = 0;
    if (!calls || !sale || !rate) return;

    function fill(inp) {
      inp.style.setProperty('--p', ((inp.value - inp.min) / (inp.max - inp.min) * 100) + '%');
    }
    function update(byUser) {
      var c = +calls.value, s = +sale.value, r = +rate.value, rev = estimate(c, s, r).revenue;
      $('#callsv').textContent = c;
      $('#salev').textContent = money(s);
      $('#ratev').textContent = r + '%';
      $('#rev').textContent = money(rev);
      $$('[data-rev2]', box).forEach(function (el) { el.textContent = money(rev); });
      var max = Math.max(rev, fee, 1);
      $('[data-bar="fee"]', box).style.setProperty('--w', (fee / max * 100) + '%');
      $('[data-bar="rev"]', box).style.setProperty('--w', (rev / max * 100) + '%');
      var x = rev / fee, pays = x >= 1;
      $('[data-roi="win"]', box).hidden = !pays;
      $('[data-roi="lose"]', box).hidden = pays;
      $$('[data-roi-x]', box).forEach(function (el) { el.textContent = x >= 10 ? Math.round(x) : x.toFixed(1); });
      [calls, sale, rate].forEach(fill);
      if (!byUser) return;
      store.set('mj_calc', JSON.stringify({ c: c, s: s }), session);   // the application form starts from these
      clearTimeout(liveTimer);
      liveTimer = setTimeout(function () {
        if (liveEl) liveEl.textContent = (lang() === 'es' ? 'Ingreso estimado recuperado al mes: ' : 'Estimated revenue recovered per month: ') + money(rev);
      }, 800);
    }
    [calls, sale, rate].forEach(function (inp) { inp.addEventListener('input', function () { update(true); }); });
    update(false);
  });

  /* ---------- sticky call to action on phones ---------- */
  safe('dock', function () {
    var dock = $('[data-dock]'), heroCta = $('[data-hero-cta]');
    if (!dock || !heroCta || !hasIO) return;
    var past = false, blocking = [];
    var update = function () { dock.classList.toggle('on', past && blocking.length === 0); };
    new IntersectionObserver(function (es) {
      past = !es[0].isIntersecting && es[0].boundingClientRect.top < 0;
      update();
    }).observe(heroCta);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        var i = blocking.indexOf(en.target);
        if (en.isIntersecting && i < 0) blocking.push(en.target);
        if (!en.isIntersecting && i > -1) blocking.splice(i, 1);
      });
      update();
    });
    /* It also stays away while the demo is on screen, so it never covers the conversation or its buttons. */
    $$('.phone, .alert, .stage__controls, .calc__result .btn, .price__main .btn, .final .cta-row, .foot').forEach(function (el) { io.observe(el); });
  });

  /* ---------- forms ---------- */
  var TEXT = {
    en: {
      reach: 'Add a phone number or an email so we can reach you.',
      name: 'Please add your business name.',
      agree: 'Please tick the box so we can contact you.',
      email: 'That email does not look right. Please check it.',
      phone: 'That phone number does not look right. Use 10 digits, like 305 555 1234.',
      rate: 'Too many applications from this connection today. Please email us instead.',
      generic: 'Something went wrong. Please check the form and try again.',
      sending: 'Sending…'
    },
    es: {
      reach: 'Agrega un teléfono o un correo para poder contactarte.',
      name: 'Agrega el nombre de tu negocio.',
      agree: 'Marca la casilla para que podamos contactarte.',
      email: 'Ese correo no parece correcto. Revísalo, por favor.',
      phone: 'Ese teléfono no parece correcto. Usa 10 dígitos, como 305 555 1234.',
      rate: 'Hay demasiadas solicitudes desde esta conexión hoy. Escríbenos por correo.',
      generic: 'Algo salió mal. Revisa el formulario e inténtalo de nuevo.',
      sending: 'Enviando…'
    }
  };
  function tx(key) { return (TEXT[lang()] || TEXT.en)[key] || TEXT.en[key] || TEXT.en.generic; }

  /* US numbers become +1XXXXXXXXXX. Anything else is left as typed. */
  function tidyPhone(v) {
    var digits = (v || '').replace(/\D/g, '');
    if (digits.length === 10) return '+1' + digits;
    if (digits.length === 11 && digits.charAt(0) === '1') return '+' + digits;
    return (v || '').trim();
  }

  function busyButton(form, isBusy) {
    $$('button[type=submit], button:not([type])', form).forEach(function (b) {
      b.disabled = isBusy;
      b.setAttribute('aria-busy', String(isBusy));
    });
    form.classList.toggle('is-busy', isBusy);
  }

  /* A step is ticked once it is filled in and every step before it is too, so the ticks read top to bottom
     (the missed-call numbers come prefilled and would otherwise tick before the business name). */
  function markSections(form) {
    var before = true;
    $$('fieldset[data-step]', form).forEach(function (fs) {
      var need = $$('[required]', fs), any = $$('input:not([type=hidden]):not([type=checkbox]), textarea, select', fs);
      var done = need.length
        ? need.every(function (i) { return i.type === 'checkbox' ? i.checked : i.value.trim(); })
        : any.some(function (i) { return i.value.trim(); });
      if (fs.hasAttribute('data-any')) {
        done = $$(fs.getAttribute('data-any'), fs).some(function (i) { return i.value.trim(); });
      }
      fs.classList.toggle('is-done', !!done && before);
      before = before && !!done;
    });
  }

  /* An application that could not be sent (our server was unreachable) waits on this device.
     Each time a page opens it is tried once more, for up to a week. */
  var PENDING = 'mj_apply_pending';
  safe('pending application', function () {
    var p = JSON.parse(store.get(PENDING) || 'null');
    if (!p || !p.to || !p.body || !win.fetch) return;
    if (Date.now() - (p.at || 0) > 7 * 864e5) { store.del(PENDING); return; }
    setTimeout(function () {
      if (!store.get(PENDING)) return;                       // sent by hand in the meantime
      fetch(p.to, { method: 'POST', body: new URLSearchParams(p.body), headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          store.del(PENDING);                                // delivered, or refused for a reason a retry won't fix
          if (!d || !d.ok) return;
          store.del('mj_apply_draft');
          store.set('mj_applied', JSON.stringify({ name: p.name || '' }), session);
          if ($('[data-apply]') && d.next) location.assign(d.next);
        })
        .catch(function () { /* still unreachable: try again on the next page */ });
    }, 2500);
  });

  safe('apply form', function () {
    var form = $('[data-apply]');
    if (!form) return;
    var DRAFT = 'mj_apply_draft';
    var FIELDS = ['business_name', 'industry', 'city', 'missed_per_week', 'avg_job_value', 'spanish_pct', 'contact_name', 'phone', 'email', 'notes', 'source'];
    var f = function (name) { return form.elements[name]; };
    var alertBox = $('[data-form-alert]', form), offline = $('[data-offline]', form);
    var loadedAt = Date.now(), fromServer = form.hasAttribute('data-has-values');

    /* start from what the visitor already told us: a saved draft, or the home page calculator */
    safe('draft', function () {
      if (fromServer) return;
      var draft = JSON.parse(store.get(DRAFT) || 'null');
      var calc = JSON.parse(store.get('mj_calc', session) || 'null');
      if (calc) {
        if (f('missed_per_week')) f('missed_per_week').value = calc.c;
        if (f('avg_job_value')) f('avg_job_value').value = calc.s;
      }
      if (draft) FIELDS.forEach(function (k) { if (f(k) && draft[k] != null && draft[k] !== '') f(k).value = draft[k]; });
    });
    var saveTimer = 0, sent = false;
    function saveDraft() {
      clearTimeout(saveTimer);
      if (sent) return;
      saveTimer = setTimeout(function () {
        var d = {};
        FIELDS.forEach(function (k) { if (f(k)) d[k] = f(k).value; });
        store.set(DRAFT, JSON.stringify(d));
      }, 400);
    }

    /* instant estimate */
    var rate = parseFloat(form.getAttribute('data-rate')) || 10;
    var price = parseFloat(form.getAttribute('data-price')) || 97;
    function quote() {
      var missed = parseFloat(f('missed_per_week').value) || 0, sale = parseFloat(f('avg_job_value').value) || 0;
      var e = estimate(missed, sale, rate), has = missed > 0 && sale > 0;
      $$('[data-est]').forEach(function (box) { box.classList.toggle('is-empty', !has); });
      $$('[data-est-rev]').forEach(function (el) { el.textContent = money(e.revenue); });
      $$('[data-est-book]').forEach(function (el) { el.textContent = e.booked >= 10 ? Math.round(e.booked) : e.booked.toFixed(1); });
      $$('[data-est-year]').forEach(function (el) { el.textContent = money(e.revenue * 12); });
      $$('[data-est-x]').forEach(function (el) {
        var x = e.revenue / price;
        el.textContent = x >= 10 ? Math.round(x) : x.toFixed(1);
        var row = el.closest('[data-est-roi]');
        if (row) row.hidden = !(has && x >= 1);
      });
    }

    function showAlert(msg) {
      if (!alertBox) return;
      alertBox.textContent = msg || '';
      alertBox.hidden = !msg;
      if (msg) alertBox.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' });
    }
    /* guided steps: a welcome, one topic per screen, the estimate, then the application itself */
    var screens = $$('[data-screen]', form), at = 0, grid = form.closest('.signup__grid');
    var count = $('[data-wiz-count]', form);
    function countUp() {                                  // the estimate counts up once, like a readout settling
      if (still() || !win.requestAnimationFrame) return;
      var els = $$('[data-screen=reveal] [data-est-rev], [data-screen=reveal] [data-est-year]', form);
      var goals = els.map(function (el) { return parseFloat(el.textContent.replace(/[^0-9.]/g, '')) || 0; }), t0 = 0;
      function step(ts) {
        t0 = t0 || ts;
        var k = Math.min(1, (ts - t0) / 900), e = 1 - Math.pow(1 - k, 3);
        els.forEach(function (el, i) { el.textContent = money(goals[i] * e); });
        if (k < 1) requestAnimationFrame(step); else quote();
      }
      requestAnimationFrame(step);
    }
    function go(n, focus) {
      at = Math.max(0, Math.min(screens.length - 1, n));
      screens.forEach(function (el, i) { el.classList.toggle('is-on', i === at); });
      var name = screens[at].getAttribute('data-screen');
      form.setAttribute('data-at', name);
      if (grid) grid.setAttribute('data-at', name);
      var total = screens.length - 1, pad = function (n) { return (n < 10 ? '0' : '') + n; };
      $$('[data-wiz-segs] i', form).forEach(function (seg, i) { seg.classList.toggle('on', i < at); });
      if (count) count.textContent = at ? pad(at) + ' / ' + pad(total) + '  ·  ' + (screens[at].getAttribute('data-name-' + lang()) || '') : '';
      if (name === 'reveal') countUp();
      if (focus) {
        var top = form.getBoundingClientRect().top + win.pageYOffset - 110;
        if (win.pageYOffset > top) win.scrollTo({ top: top, behavior: still() ? 'auto' : 'smooth' });
        var first = $('input:not([type=hidden]):not([tabindex="-1"]), textarea', screens[at]);
        if (first && at) first.focus({ preventScroll: true });
      }
    }
    function screenOf(el) { for (var i = 0; i < screens.length; i++) if (screens[i].contains(el)) return i; return at; }
    if (screens.length) {
      form.classList.add('is-wiz');
      if (grid) grid.classList.add('is-wiz');
      $$('[data-wiz-next]', form).forEach(function (btn) {
        btn.addEventListener('click', function () {
          showAlert('');
          if (screens[at].getAttribute('data-screen') === 'biz' && !f('business_name').value.trim()) {
            invalid(f('business_name'), tx('name')); return;
          }
          go(at + 1, true);
        });
      });
      $$('[data-wiz-back]', form).forEach(function (btn) { btn.addEventListener('click', function () { showAlert(''); go(at - 1, true); }); });
      form.addEventListener('keydown', function (e) {       // Enter moves on instead of sending half an application
        if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && screens[at].getAttribute('data-screen') !== 'finish') {
          e.preventDefault();
          var next = $('[data-wiz-next]', screens[at]) || $('[data-wiz-next]', screens[at].nextElementSibling || form);
          if (next) next.click();
        }
      });
      var bad = $('[aria-invalid]', form);
      go(bad ? screenOf(bad) : 0, false);
    }
    function invalid(input, msg) {
      if (input && screens.length && screenOf(input) !== at) go(screenOf(input), false);
      $$('[aria-invalid]', form).forEach(function (i) { i.removeAttribute('aria-invalid'); });
      if (input) { input.setAttribute('aria-invalid', 'true'); input.focus({ preventScroll: true }); }
      showAlert(msg);
    }
    function check() {
      if (!f('business_name').value.trim()) { invalid(f('business_name'), tx('name')); return false; }
      var phone = f('phone').value.trim(), email = f('email').value.trim();
      if (!phone && !email) { invalid(f('phone'), tx('reach')); return false; }
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) { invalid(f('email'), tx('email')); return false; }
      if (phone && phone.replace(/\D/g, '').length < 7 && !email) { invalid(f('phone'), tx('phone')); return false; }
      if (!f('agree').checked) { invalid(f('agree'), tx('agree')); return false; }
      return true;
    }
    function mailtoLink() {
      var to = form.getAttribute('data-mailto');
      if (!to) return '';
      var lines = FIELDS.map(function (k) { return f(k) && f(k).value.trim() ? k.replace(/_/g, ' ') + ': ' + f(k).value.trim() : ''; }).filter(Boolean);
      return 'mailto:' + to + '?subject=' + encodeURIComponent('Founding client application: ' + f('business_name').value.trim()) +
        '&body=' + encodeURIComponent(lines.join('\n'));
    }
    function showOffline() {
      if (!offline) { showAlert(tx('generic')); return; }
      var link = $('[data-offline-mail]', offline), href = mailtoLink();
      if (link) { link.hidden = !href; if (href) link.href = href; }
      offline.hidden = false;
      offline.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'center' });
    }

    form.addEventListener('input', function (e) {
      quote(); markSections(form); saveDraft();
      if (e.target.getAttribute('aria-invalid') && e.target.value.trim()) { e.target.removeAttribute('aria-invalid'); showAlert(''); }
    });
    form.addEventListener('change', function () { markSections(form); });
    quote();
    markSections(form);

    form.setAttribute('novalidate', '');      // our own messages, in the visitor's language
    form.addEventListener('submit', function (e) {
      if (form.classList.contains('is-busy')) { e.preventDefault(); return; }
      showAlert('');
      if (offline) offline.hidden = true;
      if (!check()) { e.preventDefault(); return; }
      f('phone').value = tidyPhone(f('phone').value);
      if (f('elapsed')) f('elapsed').value = String(Date.now() - loadedAt);
      if (f('lang')) f('lang').value = lang();
      if (f('ref')) f('ref').value = (doc.referrer || '').slice(0, 300);
      if (f('landing')) f('landing').value = (store.get('mj_landing', session) || (location.pathname + location.search)).slice(0, 300);

      var body;
      try { body = new URLSearchParams(new FormData(form)); } catch (err) { body = null; }
      if (!win.fetch || !body) { busyButton(form, true); return; }      // plain form post

      e.preventDefault();
      busyButton(form, true);
      var ctl = 'AbortController' in win ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
      fetch(form.action, { method: 'POST', body: body, headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); })
        .then(function (res) {
          clearTimeout(to);
          var d = res.data || {};
          if (d.ok && d.next) {
            sent = true;
            clearTimeout(saveTimer);
            store.del(DRAFT);
            store.del(PENDING);
            store.set('mj_applied', JSON.stringify({ name: f('business_name').value.trim() }), session);
            location.assign(d.next);
            return;
          }
          busyButton(form, false);
          invalid(d.field && f(d.field) ? f(d.field) : null, d.code && TEXT.en[d.code] ? tx(d.code) : (d.error || tx('generic')));
        })
        .catch(function () {
          clearTimeout(to);
          busyButton(form, false);
          /* keep the application on this device and send it quietly the next time a page opens */
          store.set(PENDING, JSON.stringify({ to: form.action, body: body.toString(), at: Date.now(), name: f('business_name').value.trim() }));
          showOffline();
        });
    });
    var retry = offline && $('[data-offline-retry]', offline);
    if (retry) retry.addEventListener('click', function () {
      offline.hidden = true;
      if (form.requestSubmit) form.requestSubmit(); else $('button[type=submit]', form).click();
    });
    win.addEventListener('pageshow', function () { busyButton(form, false); });
  });

  safe('signup form', function () {
    var form = $('[data-signup]');
    if (!form) return;
    form.addEventListener('input', function () { markSections(form); });
    form.addEventListener('change', function () { markSections(form); });
    markSections(form);
    form.addEventListener('submit', function (e) {
      if (form.classList.contains('is-busy')) { e.preventDefault(); return; }
      ['owner_phone', 'business_phone'].forEach(function (k) {
        if (form.elements[k]) form.elements[k].value = tidyPhone(form.elements[k].value);
      });
      busyButton(form, true);                 // stops a second click creating a second signup
    });
    win.addEventListener('pageshow', function () { busyButton(form, false); });
  });

  /* ---------- small things ---------- */
  safe('small things', function () {
    var year = String(new Date().getFullYear());
    $$('[data-year]').forEach(function (el) { el.textContent = year; });

    /* remember the first page of this visit and its campaign tags, so the application can carry them */
    if (!store.get('mj_landing', session)) {
      store.set('mj_landing', (location.pathname + location.search).slice(0, 300), session);
    }

    /* the confirmation page greets the business by name */
    var who = $('[data-applied-name]');
    if (who) {
      var applied = JSON.parse(store.get('mj_applied', session) || 'null');
      if (applied && applied.name) { who.textContent = applied.name; $$('[data-applied-has]').forEach(function (el) { el.hidden = false; }); }
    }
    if (/[?&]paid=1/.test(location.search)) $$('[data-paid]').forEach(function (el) { el.hidden = false; });

    /* admin: a status menu saves as soon as it changes */
    $$('[data-autosubmit]').forEach(function (el) {
      el.addEventListener('change', function () { if (el.form) el.form.submit(); });
    });
    $$('[data-confirm]').forEach(function (el) {
      el.addEventListener('click', function (e) { if (!win.confirm(el.getAttribute('data-confirm'))) e.preventDefault(); });
    });
  });

  applyLang(lang(), false);
  labelMotion();
})();
