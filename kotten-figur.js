/* kotten-figur.js – Skolappars officiella Kotten, ritad i canvas med drawImage.
 *
 * Filerna i kotten/ är hämtade från https://www.skolappar.org/kotten/<humör>.svg (get_kotten på
 * Skolappars MCP; fria att använda i skolappar). Guiden säger: rita inte en egen Kotten.
 * Enda ändringen i filerna: width="120" height="120" på <svg>, så att alla webbläsare kan rita
 * dem i en canvas (utan en egen storlek blir en SVG-bild 0 px bred i vissa).
 *
 *   KOTTEN.drawAtFeet(ctx, x, y, bredd, { mood: 'hej' })   fötterna på (x, y)
 *   KOTTEN.draw(ctx, cx, cy, storlek, { mood: 'jublar' })  mitten på (cx, cy)
 *   KOTTEN.src('jublar')                                   filens adress, för <img>
 *
 * Humören: hej (vinkar), vantar (barnets tur), granskar, godkand (rätt), jublar (resultatet),
 * gillar, forsok (försök igen), sover. Bara de som ligger i kotten/ går att använda.
 */
(function () {
  'use strict';
  var bilder = {};
  function src(m) { return 'kotten/' + (m || 'hej') + '.svg'; }
  function bild(m) {
    m = m || 'hej';
    var b = bilder[m];
    if (!b) { b = new Image(); b.decoding = 'async'; b.src = src(m); bilder[m] = b; }
    return b;
  }
  function klar(b) { return b && b.complete && b.naturalWidth > 0; }
  function ladda(lista) { for (var i = 0; i < lista.length; i++) bild(lista[i]); }

  function draw(ctx, cx, cy, size, opt) {
    var b = bild(opt && opt.mood);
    if (!klar(b)) b = bilder.hej;          /* medan humöret laddas: den vinkande */
    if (!klar(b)) return;
    ctx.drawImage(b, cx - size / 2, cy - size / 2, size, size);
  }
  /* Figuren står med fötterna på y = 112 av 120 i filen. */
  function drawAtFeet(ctx, x, y, width, opt) {
    draw(ctx, x, y - (112 - 60) * width / 120, width, opt);
  }

  window.KOTTEN = { draw: draw, drawAtFeet: drawAtFeet, src: src, ladda: ladda };
  ladda(['hej']);
})();
