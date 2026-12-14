/* DK Transport - nawigacja, ruch przy przewijaniu i przejscia miedzy podstronami.
   Zasada bezpieczenstwa: stany startowe (ukryte litery, przypiete sceny) wlacza dopiero ten plik
   klasami .anim / .pin na <html>. Blad w skrypcie = strona wyglada zwyczajnie, nigdy pusto. */
(function () {
  'use strict';
  var d = document, w = window, html = d.documentElement;
  var q = function (s, r) { return (r || d).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var RM = false;
  try { RM = w.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var clamp = function (v) { return v < 0 ? 0 : (v > 1 ? 1 : v); };

  /* ---------- menu na telefonie ---------- */
  try {
    var burger = q('.burger');
    if (burger) {
      burger.addEventListener('click', function () {
        var on = html.classList.toggle('menu-otwarte');
        burger.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
      d.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && html.classList.contains('menu-otwarte')) {
          html.classList.remove('menu-otwarte'); burger.setAttribute('aria-expanded', 'false');
        }
      });
    }
  } catch (e) {}

  /* ---------- przejscie miedzy podstronami (kurtyna) ---------- */
  try {
    d.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      var href = a.getAttribute('href') || '';
      if (!href || /^(#|tel:|mailto:|sms:|https?:|\/\/)/i.test(href)) return;
      if (!/\.html(#.*)?$/i.test(href)) return;
      e.preventDefault();
      html.classList.remove('menu-otwarte');
      html.classList.add('wyjscie');
      w.setTimeout(function () { w.location.href = href; }, RM ? 0 : 480);
    });
    w.addEventListener('pageshow', function (e) { if (e.persisted) html.classList.remove('wyjscie'); });
  } catch (e) {}

  /* ---------- sierotki: spojnik nie zostaje na koncu wiersza ---------- */
  try {
    qa('main p, main li, footer p').forEach(function (el) {
      var tw = d.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n, lista = [];
      while ((n = tw.nextNode())) lista.push(n);
      lista.forEach(function (t) {
        var s = t.nodeValue, s2 = s.replace(/(^|[\s(])([aiouwzAIOUWZ])\s+(?=\S)/g, '$1$2 ');
        if (s2 !== s) t.nodeValue = s2;
      });
    });
  } catch (e) {}

  var ruch = false;
  try {
    /* ---------- naglowki: litera po literze ---------- */
    var nr = 0;
    var tnij = function (wezel, cel) {
      Array.prototype.slice.call(wezel.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var czesci = n.nodeValue.split(/( +|\n+)/);
          czesci.forEach(function (cz) {
            if (!cz) return;
            if (/^[ \n]+$/.test(cz)) { cel.appendChild(d.createTextNode(' ')); return; }
            var sl = d.createElement('span'); sl.className = 'sl';
            Array.prototype.forEach.call(cz, function (znak) {
              var z = d.createElement('span'); z.className = 'zn';
              z.style.setProperty('--i', nr++);
              z.textContent = znak; sl.appendChild(z);
            });
            cel.appendChild(sl);
          });
        } else if (n.nodeType === 1 && n.tagName === 'BR') {
          cel.appendChild(d.createElement('br'));
        } else if (n.nodeType === 1) {
          var kopia = n.cloneNode(false); cel.appendChild(kopia); tnij(n, kopia);
        }
      });
    };
    if (!RM) {
      qa('.tyt, .hero-tytul').forEach(function (h) {
        var tekst = (h.textContent || '').replace(/\s+/g, ' ').trim();
        if (!tekst || tekst.length > 140) return;
        nr = 0;
        var pud = d.createElement('span'); pud.setAttribute('aria-hidden', 'true');
        tnij(h, pud);
        h.setAttribute('aria-label', tekst);
        while (h.firstChild) h.removeChild(h.firstChild);
        Array.prototype.slice.call(pud.childNodes).forEach(function (n) { h.appendChild(n); });
        // aria-hidden na dzieciach, etykieta na naglowku
        qa('.sl', h).forEach(function (s) { s.setAttribute('aria-hidden', 'true'); });
      });
      html.classList.add('anim');
      ruch = true;
    }

    /* ---------- odslanianie przy przewijaniu (bez IntersectionObserver - dziala tez w karcie w tle) ---------- */
    var czekaja = ruch ? qa('.tyt, .hero-tytul, .wej, .kreska') : [];
    var odslon = function () {
      if (!czekaja.length) return;
      var vh = w.innerHeight || 800, zostaja = [];
      czekaja.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < vh * 0.9 && r.bottom > -vh * 0.5) el.classList.add('in');
        else if (r.bottom <= -vh * 0.5) el.classList.add('in');
        else zostaja.push(el);
      });
      czekaja = zostaja;
    };

    /* ---------- pasek: jasny/ciemny wg sekcji pod spodem (zawsze widoczny) ---------- */
    var pasek = q('.pasek'), strefy = qa('[data-ton]'), okna = qa('.stopklatka');
    var ton = function () {
      if (!pasek) return;
      var y = w.pageYOffset || 0, linia = 34, t = null;
      for (var i = 0; i < strefy.length; i++) {
        var r = strefy[i].getBoundingClientRect();
        if (r.top <= linia && r.bottom > linia) t = strefy[i].getAttribute('data-ton');
      }
      if (t) pasek.classList.toggle('pasek--jasny', t === 'jasny');
      pasek.classList.toggle('pasek--tlo', y > 40);
    };
    /* okno na nieruchome zdjecie: warstwe wlaczamy dopiero w poblizu ekranu */
    var oknaStk = function () {
      var vh = w.innerHeight || 800;
      okna.forEach(function (o) {
        var r = o.getBoundingClientRect();
        o.classList.toggle('stk-on', r.top < vh * 1.5 && r.bottom > -vh * 0.5);
      });
    };

    /* ---------- sceny: postep przewijania -> zmienna --p (z wygladzaniem) ---------- */
    var duzy = function () { return (w.innerWidth || 0) >= 961; };
    var sceny = qa('[data-scena]').map(function (el) {
      return { el: el, typ: el.getAttribute('data-scena'), cur: -1, tgt: 0 };
    });
    var licz = function (s) {
      var r = s.el.getBoundingClientRect(), vh = w.innerHeight || 800;
      if (s.typ === 'wyjscie') return clamp(-r.top / Math.max(1, r.height));
      if (s.typ === 'pin' && html.classList.contains('pin') && duzy()) return clamp(-r.top / Math.max(1, r.height - vh));
      return clamp((vh - r.top) / (vh + r.height));
    };
    var maluj = function (s) {
      var p = s.cur, el = s.el;
      el.style.setProperty('--p', p.toFixed(4));
      if (el.classList.contains('trzy')) {
        var akt = p < 0.34 ? 0 : (p < 0.67 ? 1 : 2);
        if (el.getAttribute('data-akt') !== String(akt)) el.setAttribute('data-akt', akt);
      }
      if (s.licznik) {
        var pinuje = s.typ === 'pin' && html.classList.contains('pin') && duzy();
        var k = pinuje ? clamp(p / 0.82) : clamp((p - 0.18) / 0.4);
        s.licznik.textContent = String(Math.round(k * s.ile));
        el.style.setProperty('--k', k.toFixed(4));
        if (s.dopisek) s.dopisek.style.opacity = k > 0.97 ? '1' : '0';
      }
    };
    sceny.forEach(function (s) {
      var l = q('.licznik-nr', s.el);
      if (l && ruch) {
        s.licznik = l; s.ile = parseInt(l.getAttribute('data-do') || l.textContent, 10) || 0;
        s.dopisek = q('.licznik-dopisek', s.el);
        if (s.dopisek) s.dopisek.style.transition = 'opacity .8s ease';
      }
    });
    var wymiary = function () {
      var vw = d.documentElement.clientWidth || w.innerWidth || 0;
      qa('.tasma-rzad, .liczby-rzad').forEach(function (rz) {
        var nad = Math.max(0, rz.scrollWidth - vw);
        rz.style.setProperty('--dx', (-nad) + 'px');
      });
      qa('.wartosci-rzad').forEach(function (rz) {
        rz.style.setProperty('--dxw', Math.max(0, rz.scrollWidth - vw * 0.8) + 'px');
      });
    };
    var petla = 0;
    var krok = function () {
      petla = 0;
      var dalej = false;
      sceny.forEach(function (s) {
        if (s.cur < 0 || !ruch) s.cur = s.tgt;
        else {
          var roz = s.tgt - s.cur;
          if (Math.abs(roz) < 0.0006) s.cur = s.tgt; else { s.cur += roz * 0.14; dalej = true; }
        }
        maluj(s);
      });
      if (dalej) petla = w.requestAnimationFrame(krok);
    };
    var czeka = false;
    var odswiez = function () {
      czeka = false;
      sceny.forEach(function (s) { s.tgt = licz(s); });
      ton(); odslon(); oknaStk();
      if (!petla) petla = w.requestAnimationFrame(krok);
    };
    var naPrzewijanie = function () { if (czeka) return; czeka = true; w.requestAnimationFrame(odswiez); };

    /* wielki tytul nie moze wyjsc poza ekran (dlugie slowo, waski ekran) */
    var dopasuj = function () {
      qa('.hero-tytul').forEach(function (h) {
        h.style.fontSize = '';
        var dost = h.clientWidth, naj = 0;
        qa('.l1, .l2', h).forEach(function (l) { naj = Math.max(naj, l.scrollWidth); });
        if (dost && naj > dost) {
          var fs = parseFloat(w.getComputedStyle(h).fontSize) || 0;
          if (fs) h.style.fontSize = Math.floor(fs * dost / naj * 0.985) + 'px';
        }
      });
    };
    if (ruch && sceny.length) html.classList.add('pin');
    dopasuj();
    wymiary(); odswiez();
    w.addEventListener('scroll', naPrzewijanie, { passive: true });
    w.addEventListener('resize', function () { dopasuj(); wymiary(); naPrzewijanie(); }, { passive: true });
    w.addEventListener('load', function () { wymiary(); naPrzewijanie(); });
    d.addEventListener('visibilitychange', naPrzewijanie);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { dopasuj(); wymiary(); naPrzewijanie(); });
    w.setTimeout(function () { html.classList.add('gotowe'); naPrzewijanie(); }, 60);
    w.setInterval(function () { if (czekaja.length) odslon(); oknaStk(); }, 1200);
  } catch (e) {
    html.classList.remove('anim'); html.classList.remove('pin');
  }
})();


// LICZNIK WAŻNOŚCI DEMA (K. 09.08: pełne odliczanie dni/godzin/minut/sekund).
// Element wstrzykuje multipage TYLKO w dema. Nie wita klienta przy wejściu - wjeżdża
// po zejściu z pierwszego ekranu i chowa się po powrocie na górę.
(function () {
  var el = document.querySelector('.demo-wazne');
  if (!el || !el.getAttribute('data-do')) return;
  var koniec = new Date(el.getAttribute('data-do') + 'T23:59:59');
  if (isNaN(koniec)) return;
  var txt = el.querySelector('.dw-txt') || el;
  var dwa = function (n) { return (n < 10 ? '0' : '') + n; };

  var cykl = parseInt(el.getAttribute('data-cykl') || '0', 10);   // dni; 0 = brak wznowienia
  function tyka() {
    var teraz = new Date(), ms = koniec - teraz;
    // po wygaśnięciu licznik rusza od nowa (K. 10.08) - dema i tak zostają, a odliczanie
    // ma dawać klientowi realne poczucie, że sprawa ma termin.
    while (ms <= 0 && cykl > 0) {
      koniec = new Date(koniec.getTime() + cykl * 86400000);
      ms = koniec - teraz;
    }
    if (ms <= 0) { txt.innerHTML = 'Wersja pokazowa wygasła'; el.classList.add('is-koniec'); return false; }
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400);
    var g = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sek = s % 60;
    var zegar = dwa(g) + ':' + dwa(m) + ':' + dwa(sek);
    txt.innerHTML = d > 0
      ? 'Wersja pokazowa · <b>' + d + ' dni</b> <span class="dw-zeg">' + zegar + '</span>'
      : 'Wersja pokazowa · <b class="dw-pilne">' + zegar + '</b>';
    el.classList.toggle('is-pilne', d === 0);
    return true;
  }
  if (tyka() !== false) setInterval(tyka, 1000);
  el.hidden = false;

  var tick = false;
  function stan() {
    el.classList.toggle('is-on', (window.scrollY || 0) > window.innerHeight * 0.55);
    tick = false;
  }
  window.addEventListener('scroll', function () {
    if (tick) return; tick = true; requestAnimationFrame(stan);
  }, { passive: true });
  stan();
})();


/* === DOLNY PASEK MOBILE: chowa się przy stopce ===
   Lekcja 13.08.2026 (Zielony Azymut): klient zgłosił, że pasek „Zapytaj o termin"
   zasłania treść na dole strony. Rezerwę pod treścią daje CSS (razem z safe-area
   iPhone'a), a tu drugie zabezpieczenie: gdy w kadrze jest stopka albo sekcja CTA
   — czyli te same przyciski — pasek zjeżdża w dół i wraca po odjechaniu w górę.
   Brak IntersectionObserver = pasek zostaje widoczny, czyli stan sprzed zmiany. */
(function () {
  try {
    var pasek = document.querySelector('.sticky-reserve, .sticky-call');
    if (!pasek || !('IntersectionObserver' in window)) return;
    var cele = document.querySelectorAll('footer');
    if (!cele.length) return;
    var widoczne = 0;
    var io = new IntersectionObserver(function (wpisy) {
      wpisy.forEach(function (w) { widoczne += w.isIntersecting ? 1 : -1; });
      if (widoczne < 0) widoczne = 0;
      pasek.classList.toggle('schowany', widoczne > 0);
    }, { threshold: 0.01 });
    cele.forEach(function (el) { io.observe(el); });
  } catch (e) {}
})();

/* === licznik otwarć demo (buy-signal) v3 — geo po stronie serwera === */
(function(){try{if(String(location.protocol).indexOf('http')!==0)return;try{if(/[?&#]team=1/.test(location.search+location.hash)){localStorage.setItem('nb_team','1');}}catch(e){}try{if(localStorage.getItem('nb_team')==='1')return;}catch(e){}if(/crm-newbeginning|crm\.impulseo\.pl/.test(document.referrer||''))return;try{if(navigator.webdriver)return;}catch(e){}try{if(/^https?:\/\/(kris20032|impulseo-pl)\.github\.io\/?$/i.test(document.referrer||''))return;}catch(e){}if(sessionStorage.getItem('_dv'))return;sessionStorage.setItem('_dv','1');var seg=(location.pathname.split('/').filter(Boolean)[0])||'';var base=location.origin+(seg?('/'+seg):'');var ua='';try{ua=(navigator.userAgent||'').slice(0,300);}catch(e){}var EP='https://zngfubfinbojfgaxdrbf.supabase.co/functions/v1/demo-view';try{fetch(EP,{method:'POST',keepalive:true,headers:{'Content-Type':'text/plain'},body:JSON.stringify({demo_url:base,page:location.pathname,referrer:(document.referrer||null),user_agent:(ua||null)})}).catch(function(){});}catch(e){}}catch(e){}})();
