/* ljudknapp.js – ljud på och av, uppe till höger (Skolappars konvention: stjärnor och ljudknapp
 * uppe till höger, Kottens hörn uppe till vänster lämnas tomt).
 *
 *   window.__tyst                 -> true när ljudet är av; appens toner, sma-ljud.js och rösten
 *                                    (ljud/rosten.js) frågar efter den innan de spelar
 *   window.__ljudPlats(top, right) -> appen flyttar knappen så att den inte täcker något (px)
 *
 * Valet sparas bara på enheten (localStorage). När ljudet stängs av berättar appen det för
 * Skolappars kodsnutt: skolappar.event('sound_off').
 */
(function () {
  'use strict';
  var NYCKEL = 'ljud';
  var tyst = false;
  try { tyst = localStorage.getItem(NYCKEL) === 'av'; } catch (e) {}
  window.__tyst = tyst;

  var css = document.createElement('style');
  css.textContent =
    '#ljud{position:fixed;top:12px;right:12px;z-index:6;width:48px;height:48px;padding:0;' +
    'border:2px solid rgba(96,84,62,.28);border-radius:50%;background:rgba(255,253,246,.92);' +
    'box-shadow:0 2px 6px rgba(40,44,50,.15);display:flex;align-items:center;justify-content:center;' +
    'color:#5a4a34;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
    '#ljud svg{width:28px;height:28px;display:block}' +
    '#ljud:focus-visible{outline:3px solid #2f6b7a;outline-offset:2px}';
  document.head.appendChild(css);

  var b = document.createElement('button');
  b.id = 'ljud';
  b.type = 'button';
  /* en högtalare med ljudvågor (på) eller med ett kryss (av) */
  var HOGTALARE = '<path d="M4 9.5h3.6L13 5v14l-5.4-4.5H4z" fill="currentColor"/>';
  var VAGOR = '<path d="M16 9a4 4 0 0 1 0 6M18.6 6.4a7.6 7.6 0 0 1 0 11.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>';
  var KRYSS = '<path d="M16.2 9.2l5.6 5.6M21.8 9.2l-5.6 5.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>';
  function visa() {
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + HOGTALARE + (window.__tyst ? KRYSS : VAGOR) + '</svg>';
    b.setAttribute('aria-pressed', String(!window.__tyst));
    b.setAttribute('aria-label', window.__tyst ? 'Ljud av' : 'Ljud på');
    b.title = window.__tyst ? 'Ljud av' : 'Ljud på';
  }
  b.addEventListener('click', function () {
    window.__tyst = !window.__tyst;
    try { localStorage.setItem(NYCKEL, window.__tyst ? 'av' : 'pa'); } catch (e) {}
    if (window.__tyst) {
      if (window.__rostStopp) window.__rostStopp();
      try { if (window.skolappar) window.skolappar.event('sound_off'); } catch (e) {}
    }
    visa();
  });
  /* knappen är inte en del av spelet: låt inte trycket nå spelets egna lyssnare */
  b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  b.addEventListener('pointerup', function (e) { e.stopPropagation(); });
  visa();
  document.body.appendChild(b);

  window.__ljudPlats = function (top, right) {
    b.style.top = Math.round(top) + 'px';
    b.style.right = Math.round(right) + 'px';
  };
})();
