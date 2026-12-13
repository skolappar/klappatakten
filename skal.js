/* skal.js – startskärmen och resultatet som HTML ovanpå spelets canvas (Skolappars upplägg:
 * startskärmen med namn, en mening, Spela, raden med årskurs och tid, »För dig som är vuxen«
 * och versionen; en omgång slutar med stjärnor, »X av Y« och knapparna Spela igen och Tillbaka).
 *
 *   SKAL.koppla({ spela: fn, igen: fn, tillbaka: fn })
 *   SKAL.resultat({ klara, av, rad1, rad2 })   visar resultatrutan
 *   SKAL.start()                                visar startskärmen igen
 *   SKAL.syns()                                 'start' | 'resultat' | null
 */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var start = $('start'), res = $('resultat'), fn = {};

  /* medan startskärmen eller resultatet syns sitter ljudknappen uppe till höger (skal.css) */
  function markera() { document.body.classList.toggle('skal-syns', !start.hidden || !res.hidden); }
  function visa(el, ja) { if (el) { el.hidden = !ja; } markera(); }
  markera();
  function forsta(el) { var b = el && el.querySelector('.huvud'); if (b) try { b.focus({ preventScroll: true }); } catch (e) {} }

  window.SKAL = {
    koppla: function (f) {
      fn = f || {};
      $('spela').addEventListener('click', function () { visa(start, false); if (fn.spela) fn.spela(); });
      $('igen').addEventListener('click', function () { visa(res, false); if (fn.igen) fn.igen(); });
      $('tillbaka').addEventListener('click', function () {
        visa(res, false); visa(start, true);
        var d = start.querySelector('details'); if (d) d.open = false;
        if (fn.tillbaka) fn.tillbaka();
        forsta(start);
      });
    },
    resultat: function (r) {
      var s = '';
      for (var i = 0; i < r.av; i++) s += '<span class="' + (i < r.klara ? 'full' : 'tom') + '">★</span>';
      $('resStjarnor').innerHTML = s;
      $('resStjarnor').setAttribute('aria-label', r.klara + ' av ' + r.av + ' stjärnor');
      $('resRad1').textContent = r.rad1 || '';
      $('resRad2').textContent = r.rad2 || '';
      visa(res, true);
      forsta(res);
    },
    start: function () { visa(res, false); visa(start, true); },
    syns: function () { return !start.hidden ? 'start' : (!res.hidden ? 'resultat' : null); }
  };
})();
