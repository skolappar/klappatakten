/* Klappa takten — Kotten klappar en takt, barnet klappar tillbaka på trumman.
 * Ekoklappning (Klappa Ampe, Ghana): sekvensminne för ljud, puls och stavelser.
 * En spelare, ingen förlust, ingen läsning. Röst: Shipholms svenska röst (OmniVoice), inspelad i
 * förväg som ljudfiler i ljud/*.mp3.
 * Testkrok: window.__kt.state() / .slag() / .ratt() / .fel() / .auto()
 */
(function () {
  'use strict';

  var c = document.getElementById('c');
  var ctx = c.getContext('2d');
  var W = 0, H = 0, DPR = 1, L = {};
  window.__errs = [];
  window.addEventListener('error', function (e) { window.__errs.push(String(e.message)); });

  var K = {
    himmel: '#fdf3dd', himmel2: '#f7e6c6',
    gras: '#8fd06e', grasM: '#7cc25e', grasD: '#66ab4d', grasL: '#a6dd88',
    trad: '#c08a55', tradD: '#96663c', tradK: '#6d4726',
    skinn: '#f6e8ca', skinnK: '#e2cda3', skinnL: '#fffaf0',
    guld: '#ffd24a', guldK: '#dda52a',
    ink: '#3f4348', vit: '#fffdf6', rod: '#e2574f', gron: '#5cc07a'
  };

  /* ---------------- ljud ---------------- */
  var AC = null;
  function ac() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
    if (AC && AC.state === 'suspended') { try { AC.resume(); } catch (e) {} }
    return AC;
  }
  function ton(f1, f2, dur, typ, vol, fordroj) {
    if (window.__tyst) return;   /* ljudknappen uppe till höger */
    var a = ac(); if (!a) return;
    var t0 = a.currentTime + (fordroj || 0);
    var o = a.createOscillator(), g = a.createGain();
    o.type = typ || 'sine';
    o.frequency.setValueAtTime(f1, t0);
    if (f2 && f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function brus(dur, vol, frek, q) {
    if (window.__tyst) return;
    var a = ac(); if (!a) return;
    var n = Math.max(1, Math.floor(a.sampleRate * dur));
    var buf = a.createBuffer(1, n, a.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = a.createBufferSource(); s.buffer = buf;
    var f = a.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.value = frek || 1600; f.Q.value = q || 1.1;
    var g = a.createGain(); g.gain.value = vol || 0.09;
    s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  /* Kottens klapp: torrt, ljust trä */
  function ljudKlapp() { brus(0.055, 0.14, 2100, 1.6); ton(520, 380, 0.06, 'triangle', 0.05); }
  /* Trumman: mörk, mjuk, tydligt annan än klappen */
  function ljudTrumma() { ton(150, 68, 0.20, 'sine', 0.20); brus(0.09, 0.05, 420, 0.7); }
  function ljudRatt() { ton(660, 660, 0.12, 'triangle', 0.09); ton(880, 880, 0.16, 'triangle', 0.08, 0.10); }
  function ljudNastan() { ton(330, 262, 0.18, 'triangle', 0.08); }
  function ljudStjarna(n) {
    var bas = 523 * Math.pow(1.06, n || 0);
    [1, 1.25, 1.5, 2].forEach(function (m, i) { ton(bas * m, bas * m, 0.20, 'triangle', 0.08, i * 0.09); });
  }
  function ljudFest() {
    [523, 587, 659, 784, 880, 1047, 784, 1047].forEach(function (f, i) {
      ton(f, f, 0.24, 'triangle', 0.08, i * 0.15);
    });
  }

  /* ---------------- röst ---------------- */
  var texten = '', textTid = 99;
  /* say: svar på det barnet just gjorde – får avbryta det som sägs. */
  function say(t) {
    texten = t; textTid = 0;
    if (window.__rost && window.__rost(t)) return true;
    return false;
  }
  /* sayKo: det spelet säger av sig självt – väntar tills repliken som spelas är klar. */
  function sayKo(t) {
    texten = t; textTid = 0;
    if (window.__rostKo && window.__rostKo(t)) return true;
    return say(t);
  }
  /* talar rösten fortfarande? Då väntar Kottens takt, så att klappen inte drunknar i rösten. */
  function talar() { return !!(window.__rostTalar && window.__rostTalar()); }

  /* Skolappars kodsnutt (www.skolappar.org/kotten.js): omgångar, nivåer och nya försök. Den laddas med defer från
     skolappar.org och kan komma efter barnets första tryck – då väntar händelserna en stund
     (högst 15 s). Går tyst förbi om den aldrig kommer. */
  var skVantar = [], skForsok = 0;
  function skKlar() { return !!(window.skolappar && typeof window.skolappar.event === 'function'); }
  function skSkicka() {
    if (skKlar()) {
      var lista = skVantar; skVantar = [];
      for (var i = 0; i < lista.length; i++) { try { window.skolappar.event(lista[i][0], lista[i][1]); } catch (e) {} }
    } else if (++skForsok < 15) setTimeout(skSkicka, 1000);
    else skVantar = [];
  }
  function sk(namn, varde) {
    skVantar.push([namn, varde]);
    if (skKlar()) skSkicka();
    else if (skVantar.length === 1) { skForsok = 0; setTimeout(skSkicka, 1000); }
  }

  /* ---------------- takterna ---------------- */
  /* 1 = klapp, 0 = vila. En siffra per slag; takterna blir längre efter hand (4, 4, 6, 6, 7 slag). */
  var PATT = [
    [1, 1, 0, 1],
    [1, 0, 1, 1],
    [1, 1, 0, 1, 0, 1],
    [1, 0, 1, 0, 1, 1],
    [1, 1, 0, 1, 1, 0, 1]
  ];
  var B0 = 0.46;            /* ett slag i sekunder */

  var G = {
    fas: 'intro', tid: 0, lvl: 0, stjarnor: 0, attempt: 0, help: false,
    patt: PATT[0], B: B0, t0: 0, ev: 0, events: [], ljus: [], taps: [],
    dinT0: 0, vantT: 0, domT: 0, lastTap: 0, paus: null,
    klappT: 9, klappN: 0, ringar: [], partiklar: [], festT: 0,
    hintT: 99, pipT: 99, spegla: 0, startRuta: null, igenRuta: null, hogtRuta: null,
    kottenGlad: 0, felT: 99, fel: 0, lyssnaT0: 0, forsta: 0, resultatVisat: false
  };
  if (window.KOTTEN && KOTTEN.ladda) KOTTEN.ladda(['hej', 'vantar', 'forsok', 'godkand', 'jublar']);

  /* ---------------- layout ---------------- */
  function layout() {
    var land = W > H * 1.02;
    L.land = land;
    L.gy = H * 0.87;
    L.ks = Math.min(W, H) * (land ? 0.215 : 0.170);
    L.kx = land ? W * 0.145 : W * 0.120;
    L.dx = land ? W * 0.62 : W * 0.56;
    L.dy = land ? H * 0.615 : H * 0.655;
    L.dr = Math.min(land ? W * 0.255 : W * 0.325, land ? H * 0.275 : H * 0.235);
    if (L.dy + L.dr > H - 62) L.dr = H - 62 - L.dy;
    L.fs = Math.max(15, Math.min(W * 0.040, H * 0.038, 26));
    L.stjR = Math.max(10, Math.min(W, H) * 0.021);
    L.stjY = Math.max(26, H * 0.055);
    L.hogR = Math.max(22, Math.min(W, H) * 0.048);
    L.hogX = W - L.hogR - 12;
    L.hogY = L.stjY + L.stjR * 1.3;
    if (!land) { L.hogY = Math.max(L.hogY, 62); }
    /* ljudknappen (ljudknapp.js) uppe till höger, under knappen som spelar takten igen (som har
       en egen pil-symbol, så att de två inte förväxlas) */
    if (window.__ljudPlats) window.__ljudPlats(L.hogY + L.hogR * 1.15 + 14, Math.max(8, L.hogR - 12));
    /* taktraden ovanför trumman */
    L.radY = Math.max(L.stjY + L.stjR * 2.6, L.dy - L.dr - Math.max(52, H * 0.075));
    L.cellGap = 10;
    L.cellW = Math.min(84, (W * 0.78 - 6 * L.cellGap) / 7);
    L.cellH = Math.max(26, Math.min(L.cellW * 0.72, H * 0.075));
  }

  function iRuta(p, r) { return r && p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h; }

  /* ---------------- spel ---------------- */
  function borja() {
    G.lvl = 0; G.stjarnor = 0; G.attempt = 0; G.help = false; G.fel = 0;
    G.forsta = 0; G.resultatVisat = false;
    G.partiklar = []; G.ringar = []; G.fas = 'lyssna';
    G.hintT = 0; G.pipT = 99;
    say('Klappa takten!');
    sk('round_start');
    spelaRunda();
  }
  function omstart() {
    G.lvl = 0; G.stjarnor = 0; G.attempt = 0; G.help = false; G.fel = 0;
    G.forsta = 0; G.resultatVisat = false; G.fas = 'lyssna';
    G.partiklar = []; G.ringar = []; G.festT = 0;
    say('Nu klappar vi igen!');
    sk('round_start');
    spelaRunda();
  }

  /* hur: 'ko' (standard) = repliken väntar på den som spelas, 'nu' = svar på ett tryck,
     'tyst' = ingen replik (den som just sades räcker, t.ex. »Nästan! Lyssna en gång till.«) */
  function spelaRunda(hur) {
    G.patt = PATT[Math.min(PATT.length - 1, G.lvl)];
    G.B = B0 * (1 + 0.10 * Math.min(2, G.attempt));
    G.events = [];
    for (var i = 0; i < G.patt.length; i++) if (G.patt[i]) G.events.push(i * G.B);
    G.ljus = [];
    for (i = 0; i < G.patt.length; i++) G.ljus.push(0);
    G.taps = []; G.ev = 0; G.t0 = G.tid; G.lyssnaT0 = G.tid; G.vantT = 0; G.pipT = 99;
    G.fas = 'lyssna';
    var rad = G.attempt === 0 ? 'Lyssna på Kotten!' : 'Lyssna en gång till.';
    if (hur === 'nu') say(rad);
    else if (hur !== 'tyst') sayKo(rad);
  }

  function klapp() {
    ljudKlapp();
    G.klappT = 0; G.klappN++;
  }

  function tillDin() {
    G.fas = 'din'; G.dinT0 = G.tid; G.vantT = 0; G.lastTap = -9;
    sayKo('Nu klappar du!');
  }

  function slag(x, y) {
    if (G.fas !== 'din') return;
    ljudTrumma();
    G.taps.push(G.tid);
    G.lastTap = G.tid;
    G.ringar.push({ x: x, y: y, t: 0 });
    var need = G.events.length;
    if (G.taps.length >= need) {
      G.fas = 'vanta';
      G.domT = G.tid + Math.max(0.16, G.B * 0.55);
    }
  }

  function dom() {
    var need = G.events.length, ok = false, dev = 0;
    if (G.taps.length === need && need > 0) {
      var ref = G.events.slice(), t0 = G.taps[0];
      dev = 0;
      for (var i = 0; i < need; i++) {
        dev = Math.max(dev, Math.abs((G.taps[i] - t0) - (ref[i] - ref[0])));
      }
      var tol = (G.help ? 0.85 : 0.42) * G.B;
      ok = dev <= tol;
    }
    if (ok) {
      if (G.attempt === 0) G.forsta++;
      G.stjarnor = Math.min(PATT.length, G.stjarnor + 1);
      ljudRatt(); ljudStjarna(G.stjarnor - 1);
      gnistor(L.dx, L.dy - L.dr * 0.3, 16);
      G.kottenGlad = 1;
      say('Rätt! Precis så.');
      G.fas = 'paus';
      G.paus = { t: 0, dur: 1.25, fn: nasta };
    } else {
      G.attempt++; G.fel++;
      if (G.attempt >= 2) G.help = true;
      ljudNastan();
      G.felT = 0;
      say('Nästan! Lyssna en gång till.');
      sk('hint');
      G.fas = 'paus';
      /* repliken säger redan »Lyssna en gång till« – takten börjar när den är klar */
      G.paus = { t: 0, dur: 1.0, fn: function () { spelaRunda('tyst'); } };
    }
    G.senastDev = Math.round(dev * 1000);
  }

  function nasta() {
    if (G.lvl + 1 >= PATT.length) { fest(); return; }
    G.lvl++; G.attempt = 0; G.help = false;
    /* takterna är 4, 4, 6, 6 och 7 slag: »längre« bara när den är det */
    sayKo(PATT[G.lvl].length > PATT[G.lvl - 1].length ? 'Nu blir den längre!' : 'En ny takt!');
    sk('level', G.lvl + 1);
    spelaRunda();
  }

  function fest() {
    G.fas = 'fest'; G.festT = 0;
    ljudFest();
    sayKo('Fest! Du klarade alla!');
    G.stjarnor = PATT.length;
    /* fem takter; varje fel försök drar ned resultatet lite (alla rätt direkt = 100) */
    sk('round_done', Math.round(100 * PATT.length / (PATT.length + G.fel)));
  }

  function gnistor(x, y, n) {
    for (var i = 0; i < n; i++) {
      G.partiklar.push({
        x: x, y: y, vx: (Math.random() - 0.5) * 300, vy: -Math.random() * 240 - 40,
        liv: 1, r: 3 + Math.random() * 5, rot: Math.random() * 6.28,
        f: [K.guld, K.vit, K.grasL, '#ffb3a0'][i % 4]
      });
    }
  }
  function konfetti() {
    for (var i = 0; i < 3; i++) {
      G.partiklar.push({
        x: Math.random() * W, y: -20, vx: (Math.random() - 0.5) * 90, vy: 60 + Math.random() * 120,
        liv: 1, r: 4 + Math.random() * 6, rot: Math.random() * 6.28,
        f: [K.guld, '#ff9fb2', '#8fd8ff', '#b6f0a0', K.vit][i % 5], konf: 1
      });
    }
  }

  /* ---------------- uppdatering ---------------- */
  function uppdatera(dt) {
    G.tid += dt;
    textTid += dt;
    if (G.hintT < 90) G.hintT += dt;
    if (G.pipT < 90) G.pipT += dt;
    if (G.felT < 90) G.felT += dt;
    G.klappT += dt;
    if (G.kottenGlad > 0) G.kottenGlad = Math.max(0, G.kottenGlad - dt * 0.7);
    for (var i = 0; i < G.ljus.length; i++) if (G.ljus[i] > 0) G.ljus[i] = Math.max(0, G.ljus[i] - dt * 0.55);

    for (i = G.partiklar.length - 1; i >= 0; i--) {
      var p = G.partiklar[i];
      p.vy += (p.konf ? 60 : 900) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * (p.konf ? 3 : 6);
      p.liv -= dt * (p.konf ? 0.22 : 1.5);
      if (p.liv <= 0 || p.y > H + 40) G.partiklar.splice(i, 1);
    }
    for (i = G.ringar.length - 1; i >= 0; i--) {
      G.ringar[i].t += dt;
      if (G.ringar[i].t > 1.1) G.ringar.splice(i, 1);
    }

    if (G.fas === 'paus' && G.paus) {
      G.paus.t += dt;
      if (G.paus.t >= G.paus.dur) { var fn = G.paus.fn; G.paus = null; fn(); }
      return;
    }

    if (G.fas === 'lyssna') {
      /* Kotten börjar klappa först när rösten har talat klart (högst 6 s väntan) */
      if (G.ev === 0 && talar() && G.tid - G.lyssnaT0 < 6) { G.t0 = G.tid; return; }
      var t = G.tid - G.t0;
      while (G.ev < G.events.length && t >= G.events[G.ev] + 0.55) {
        var idx = Math.round(G.events[G.ev] / G.B);
        if (G.ljus[idx] !== undefined) G.ljus[idx] = 1;
        klapp();
        G.ev++;
      }
      var slut = (G.events.length ? G.events[G.events.length - 1] : 0) + 0.55 + 0.45;
      if (t >= slut) tillDin();
      return;
    }

    if (G.fas === 'din') {
      G.vantT += dt;
      var need = G.events.length;
      if (G.taps.length === 0 && G.vantT > 3.2 && G.pipT > 3.2) {
        G.pipT = 0;
        if (G.hintT > 3) { sayKo('Klappa på trumman!'); G.hintT = 0; }
      }
      /* längsta vilan i takterna är två slag — vänta tre innan vi tolkar tystnaden som färdigklappat */
      if (G.taps.length > 0 && G.taps.length < need && (G.tid - G.lastTap) > 3.4 * G.B) {
        G.fas = 'vanta'; G.domT = G.tid;
      }
      if (G.taps.length === 0 && G.vantT > 9.5) {
        G.attempt = Math.min(2, G.attempt + 1);
        if (G.attempt >= 2) G.help = true;
        G.fas = 'paus'; G.paus = { t: 0, dur: 0.4, fn: spelaRunda };
      }
      return;
    }

    if (G.fas === 'vanta' && G.tid >= G.domT) { dom(); return; }

    if (G.fas === 'fest') {
      G.festT += dt;
      if (Math.random() < dt * 2.2) konfetti();
      /* resultatet när festen har börjat och berömmet hörts en stund */
      if (G.festT > 1.8 && !G.resultatVisat && window.SKAL) {
        G.resultatVisat = true;
        SKAL.resultat({
          klara: G.stjarnor, av: PATT.length,
          rad1: G.forsta + ' av ' + PATT.length + ' takter rätt på första försöket',
          rad2: 'Du klappade alla fem takterna!'
        });
      }
    }
  }

  /* Kottens humör efter vad som händer (Skolappars officiella figur, kotten/*.svg) */
  function humor() {
    if (G.fas === 'fest') return 'jublar';
    if (G.kottenGlad > 0.15) return 'godkand';
    if (G.felT < 1.6) return 'forsok';
    if (G.fas === 'din' || G.fas === 'vanta') return 'vantar';
    return 'hej';
  }

  /* ---------------- ritning ---------------- */
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function stjarna(x, y, r, fylld) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 ? r * 0.45 : r;
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (fylld) { ctx.fillStyle = K.guld; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = K.guldK; ctx.stroke(); }
    else { ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,100,70,0.45)'; ctx.stroke(); }
  }
  function hogtalare(x, y, r, puls) {
    if (puls > 0) {
      ctx.beginPath(); ctx.arc(x, y, r * (1.15 + 0.14 * Math.sin(G.tid * 7)), 0, 6.29);
      ctx.strokeStyle = 'rgba(255,210,74,' + (0.55 + 0.35 * puls) + ')'; ctx.lineWidth = 5; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29);
    ctx.fillStyle = 'rgba(255,253,246,0.94)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(150,120,80,0.45)'; ctx.stroke();
    var s = r / 26;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    /* "spela takten igen": en pil runt en klappande hand-takt (tre prickar) – inte en högtalare,
       så att den inte förväxlas med ljudknappen bredvid */
    ctx.strokeStyle = K.tradD; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 13, -2.6, 2.0); ctx.stroke();
    ctx.fillStyle = K.tradD;
    ctx.beginPath(); ctx.moveTo(-13.5, -11); ctx.lineTo(-4.5, -9.5); ctx.lineTo(-12, -2.5); ctx.closePath(); ctx.fill();
    for (var d = -1; d <= 1; d++) { ctx.beginPath(); ctx.arc(d * 5.2, 1, 2.3, 0, 6.29); ctx.fill(); }
    ctx.restore();
  }
  function text(t, x, y, fs, farg, align) {
    ctx.font = 'bold ' + fs + 'px "Trebuchet MS", ui-rounded, sans-serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = farg || K.ink;
    ctx.fillText(t, x, y);
  }

  function ritaBak() {
    var g = ctx.createLinearGradient(0, 0, 0, L.gy);
    g.addColorStop(0, K.himmel); g.addColorStop(1, K.himmel2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    /* sol */
    ctx.beginPath(); ctx.arc(W * 0.86, H * 0.14, Math.min(W, H) * 0.07, 0, 6.29);
    ctx.fillStyle = 'rgba(255,214,110,0.55)'; ctx.fill();
    /* mark */
    ctx.fillStyle = K.gras; ctx.fillRect(0, L.gy, W, H - L.gy);
    ctx.fillStyle = K.grasL;
    for (var i = 0; i < 9; i++) {
      var gx = (i * 0.13 + 0.04) * W, gw = W * 0.05;
      ctx.beginPath(); ctx.ellipse(gx, L.gy + 8, gw, 9, 0, 0, 6.29); ctx.fill();
    }
    /* träd i bakgrunden */
    for (i = 0; i < 4; i++) {
      var tx = W * (0.06 + i * 0.29), ty = L.gy - Math.min(W, H) * 0.02, ts = Math.min(W, H) * (0.045 + (i % 2) * 0.012);
      ctx.fillStyle = K.tradD; ctx.fillRect(tx - ts * 0.12, ty - ts * 1.1, ts * 0.24, ts * 1.1);
      ctx.beginPath(); ctx.arc(tx, ty - ts * 1.35, ts, 0, 6.29); ctx.fillStyle = i % 2 ? K.grasD : K.grasM; ctx.fill();
    }
  }

  function ritaTakt() {
    var n = G.patt.length;
    var cw = L.cellW, ch = L.cellH, gap = L.cellGap;
    var tot = n * cw + (n - 1) * gap;
    var x0 = W / 2 - tot / 2, y = L.radY;
    var syns = G.fas === 'lyssna' || G.help;
    for (var i = 0; i < n; i++) {
      var x = x0 + i * (cw + gap);
      rr(x, y - ch / 2, cw, ch, ch * 0.32);
      ctx.fillStyle = G.patt[i] ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.30)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = G.patt[i] ? 'rgba(150,120,80,0.55)' : 'rgba(150,120,80,0.28)';
      ctx.stroke();
      if (G.patt[i]) {
        var l = G.ljus[i] || 0;
        var a = syns ? (0.30 + 0.70 * l) : Math.max(0, l);
        if (a > 0.02) {
          ctx.beginPath();
          ctx.arc(x + cw / 2, y, Math.min(cw, ch) * 0.30, 0, 6.29);
          ctx.fillStyle = 'rgba(255,190,60,' + a.toFixed(3) + ')'; ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.arc(x + cw / 2, y, 2.6, 0, 6.29);
        ctx.fillStyle = 'rgba(120,100,70,0.35)'; ctx.fill();
      }
    }
  }

  function ritaKotten() {
    var clap = Math.max(0, 1 - G.klappT * 3.2);
    var bob = -Math.sin(clap * Math.PI) * L.ks * 0.06;
    var glad = G.kottenGlad;
    var y = L.gy + (G.fas === 'fest' ? Math.abs(Math.sin(G.festT * 4.4)) * -L.ks * 0.07 : bob);
    ctx.save();
    ctx.translate(0, y);
    if (window.KOTTEN && KOTTEN.drawAtFeet) {
      KOTTEN.drawAtFeet(ctx, L.kx, 0, L.ks, { mood: humor() });
    }
    ctx.restore();
    /* klappmärken vid händerna */
    if (clap > 0.05) {
      ctx.save();
      ctx.globalAlpha = clap;
      ctx.strokeStyle = K.guldK; ctx.lineWidth = 3; ctx.lineCap = 'round';
      var hx = L.kx + L.ks * 0.34, hy = y - L.ks * 0.34;
      for (var i = 0; i < 4; i++) {
        var a = -0.7 + i * 0.45;
        ctx.beginPath();
        ctx.moveTo(hx + Math.cos(a) * L.ks * 0.10, hy + Math.sin(a) * L.ks * 0.10);
        ctx.lineTo(hx + Math.cos(a) * L.ks * (0.18 + 0.10 * (1 - clap)), hy + Math.sin(a) * L.ks * (0.18 + 0.10 * (1 - clap)));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function ritaTrumma() {
    var x = L.dx, y = L.dy, r = L.dr;
    /* kropp */
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.16, r * 0.99, r * 0.92, 0, 0, 6.29);
    ctx.fillStyle = K.tradD; ctx.fill();
    /* skinn */
    var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, K.skinnL); g.addColorStop(0.7, K.skinn); g.addColorStop(1, K.skinnK);
    ctx.beginPath(); ctx.arc(x, y, r * 0.90, 0, 6.29);
    ctx.fillStyle = g; ctx.fill();
    /* ringar efter slag */
    for (var i = 0; i < G.ringar.length; i++) {
      var rg = G.ringar[i], u = rg.t / 1.1;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, r * (0.10 + 0.85 * u), 0, 6.29);
      ctx.strokeStyle = 'rgba(214,164,72,' + (0.55 * (1 - u)).toFixed(3) + ')';
      ctx.lineWidth = 4 * (1 - u) + 1; ctx.stroke();
    }
    /* träram + pinnar */
    ctx.beginPath(); ctx.arc(x, y, r * 0.955, 0, 6.29);
    ctx.lineWidth = r * 0.11; ctx.strokeStyle = K.trad; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.955, 0, 6.29);
    ctx.lineWidth = 2; ctx.strokeStyle = K.tradK; ctx.stroke();
    for (i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 + Math.PI / 8;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.955, y + Math.sin(a) * r * 0.955, r * 0.035, 0, 6.29);
      ctx.fillStyle = K.tradK; ctx.fill();
    }
    /* handflata som hjälp när det är barnets tur */
    if (G.fas === 'din' && G.taps.length === 0) {
      var p = 0.5 + 0.5 * Math.sin(G.tid * 3.4);
      ctx.save();
      ctx.globalAlpha = 0.30 + 0.35 * p;
      ctx.translate(x, y); ctx.scale(1 + 0.06 * p, 1 + 0.06 * p);
      /* en handflata (fingrar som sitter ihop med handen och en tumme), inte en tass */
      var hr = r * 0.30;
      ctx.fillStyle = K.vit; ctx.strokeStyle = K.tradK; ctx.lineWidth = Math.max(2, hr * 0.09);
      ctx.lineJoin = 'round';
      var hand = function () {
        rr(-hr * 0.55, -hr * 0.20, hr * 1.10, hr * 1.05, hr * 0.32); ctx.fill(); ctx.stroke();
        for (var f = 0; f < 4; f++) {
          var fx = -hr * 0.50 + f * hr * 0.335, lang = (f === 1 || f === 2) ? hr * 0.18 : 0;
          rr(fx, -hr * 0.88 - lang, hr * 0.30, hr * 0.86 + lang, hr * 0.15); ctx.fill(); ctx.stroke();
        }
        ctx.save(); ctx.translate(-hr * 0.50, hr * 0.32); ctx.rotate(-0.75);
        rr(-hr * 0.15, -hr * 0.62, hr * 0.30, hr * 0.68, hr * 0.15); ctx.fill(); ctx.stroke();
        ctx.restore();
        /* handflatan ritas om över fingrarnas nedre kanter, så att de sitter ihop */
        ctx.beginPath(); ctx.ellipse(0, hr * 0.30, hr * 0.48, hr * 0.42, 0, 0, 6.29); ctx.fill();
      };
      ctx.translate(0, r * 0.04);
      hand();
      ctx.restore();
    }
  }

  function ritaStjarnor() {
    var n = PATT.length, gap = L.stjR * 2.5;
    var x0 = W / 2 - (n - 1) * gap / 2;
    for (var i = 0; i < n; i++) stjarna(x0 + i * gap, L.stjY, L.stjR, i < G.stjarnor);
  }

  function ritaTextPill(t, x, y, fs) {
    ctx.font = 'bold ' + fs + 'px "Trebuchet MS", sans-serif';
    var w = ctx.measureText(t).width + fs * 1.5, h = fs * 1.9;
    rr(x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fillStyle = 'rgba(255,253,246,0.88)'; ctx.fill();
    text(t, x, y, fs, K.tradK);
  }

  function rita() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ritaBak();
    ritaKotten();
    ritaTrumma();
    if (G.fas !== 'intro') ritaTakt();   /* på startskärmen låg raden under undertiteln */
    ritaStjarnor();
    /* högtalaren som spelar takten igen hör till spelet: inte på start- och resultatskärmen, där
       ljudknappen sitter uppe till höger */
    if (G.fas !== 'intro' && G.fas !== 'fest') {
      hogtalare(L.hogX, L.hogY, L.hogR, (G.fas === 'din' && G.taps.length === 0 && G.pipT > 0.2) ? 1 : 0);
    }

    /* partiklar */
    for (var i = 0; i < G.partiklar.length; i++) {
      var p = G.partiklar[i];
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, p.liv));
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.f;
      ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * (p.konf ? 1.6 : 1));
      ctx.restore();
    }

    /* startskärmen och resultatet är HTML ovanpå (skal.js) */

    /* talad rad längst ned, om den finns */
    if (textTid < 3.4 && texten && G.fas !== 'intro') {
      var a = textTid < 2.4 ? 1 : Math.max(0, (3.4 - textTid) / 1.0);
      ctx.save(); ctx.globalAlpha = a;
      ritaTextPill(texten, W / 2, H - Math.max(30, H * 0.045), Math.max(14, L.fs * 0.86));
      ctx.restore();
    }
  }

  /* ---------------- inmatning ---------------- */
  function pos(e) {
    var r = c.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function ner(e) {
    var p = pos(e);
    ac();
    e.preventDefault();
    if (G.fas === 'intro' || G.fas === 'fest') return;   /* startskärmen och resultatet är HTML (skal.js) */
    /* högtalaren: hör takten igen (finns alltid, aldrig ett måste) */
    if (Math.hypot(p.x - L.hogX, p.y - L.hogY) < L.hogR * 1.5) {
      if (G.fas === 'din' || G.fas === 'vanta') { G.paus = null; spelaRunda('nu'); sk('hint'); }
      return;
    }
    if (G.fas === 'din') {
      slag(p.x, p.y);
      return;
    }
    if (G.fas === 'lyssna') {
      if (G.hintT > 2.5) { say('Lyssna först.'); G.hintT = 0; }
      return;
    }
  }

  c.addEventListener('pointerdown', ner, { passive: false });

  /* ---------------- startskärmen och resultatet (skal.js) ---------------- */
  function tillStart() {
    G.fas = 'intro'; G.lvl = 0; G.stjarnor = 0; G.attempt = 0; G.help = false; G.fel = 0;
    G.partiklar = []; G.ringar = []; G.paus = null; G.events = []; G.taps = [];
    G.patt = PATT[0]; texten = '';
    if (window.__rostStopp) window.__rostStopp();
  }
  if (window.SKAL) SKAL.koppla({ spela: function () { ac(); borja(); }, igen: function () { ac(); omstart(); }, tillbaka: tillStart });
  c.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('pointercancel', function () {});

  /* ---------------- testkrok ---------------- */
  window.__kt = {
    state: function () {
      return {
        fas: G.fas, lvl: G.lvl, stjarnor: G.stjarnor, attempt: G.attempt, help: G.help,
        need: G.events.length, taps: G.taps.length, B: Math.round(G.B * 1000) / 1000,
        tapTider: G.taps.map(function (t) { return Math.round((t - G.taps[0]) * 1000); }),
        evTider: G.events.map(function (t) { return Math.round(t * 1000); }),
        patt: G.patt.join(''), dev: G.senastDev || 0, tid: Math.round(G.tid * 1000) / 1000,
        x: Math.round(W), y: Math.round(H), land: !!L.land, fel: window.__errs.slice(0, 4)
      };
    },
    ratt: function (jitter) {
      /* lägg idealiska slag och döm — testar bedömningen, inte gesten */
      if (G.fas !== 'din') return false;
      G.taps = G.events.map(function (t) { return t + (jitter || 0); });
      G.fas = 'vanta'; G.domT = G.tid;
      dom();
      return true;
    },
    fel: function () {
      if (G.fas !== 'din') return false;
      var n = G.events.length;
      G.taps = [];
      for (var i = 0; i < n; i++) G.taps.push(i * G.B * 0.5);
      G.fas = 'vanta'; G.domT = G.tid;
      dom();
      return true;
    },
    slag: function (x, y) {
      if (G.fas !== 'din') return false;
      slag(x == null ? L.dx : x, y == null ? L.dy : y);
      return true;
    },
    hör: function () { if (G.fas === 'din' || G.fas === 'vanta') { G.paus = null; spelaRunda(); return true; } return false; },
    steg: function (dt) {
      var kvar = Math.max(0.001, Math.min(0.05, dt || 0.016));
      uppdatera(kvar);
      return this.state();
    },
    lay: function () {
      return {
        W: W, H: H, land: !!L.land, kx: L.kx, ks: L.ks, gy: L.gy,
        dx: L.dx, dy: L.dy, dr: L.dr, radY: L.radY, cellW: L.cellW, cellH: L.cellH,
        stjY: L.stjY, stjR: L.stjR, hogX: L.hogX, hogY: L.hogY, hogR: L.hogR,
        start: G.startRuta
      };
    },
    hoppa: function (sek) {
      var n = Math.round((sek || 1) / 0.02);
      for (var i = 0; i < n; i++) uppdatera(0.02);
      rita();
      return this.state();
    },
    auto: function () {
      if (G.fas === 'intro') { borja(); return 'start'; }
      if (G.fas === 'lyssna') { G.tid = G.t0 + G.events[G.events.length - 1] + 1.4; uppdatera(0.001); return 'till din'; }
      if (G.fas === 'din') { this.ratt(12); return 'slag'; }
      if (G.fas === 'paus' || G.fas === 'vanta') {
        if (G.paus) { G.paus.t = G.paus.dur; uppdatera(0.001); }
        return 'vidare';
      }
      if (G.fas === 'fest') return 'fest';
      return G.fas;
    },
    spelar: function (max) {
      var n = 0;
      while (n++ < (max || 40)) {
        var f = this.auto();
        if (f === 'fest') return 'fest';
      }
      return G.fas;
    }
  };

  /* ---------------- start ---------------- */
  function storlek() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(300, window.innerWidth); H = Math.max(300, window.innerHeight);
    c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    c.style.width = W + 'px'; c.style.height = H + 'px';
    layout();
    var rw = Math.min(W * 0.20, H * 0.20, 120);
    G.startRuta = { x: W / 2 - rw / 2, y: (L.land ? H * 0.70 : H * 0.76), w: rw, h: rw };
    G.igenRuta = G.startRuta;
  }
  window.addEventListener('resize', storlek);
  window.addEventListener('orientationchange', function () { setTimeout(storlek, 120); });
  storlek();

  var sist = performance.now();
  function varv(now) {
    var dt = Math.min(0.05, (now - sist) / 1000);
    sist = now;
    try { uppdatera(dt); rita(); }
    catch (err) { window.__errs.push(String(err && err.message || err)); }
    requestAnimationFrame(varv);
  }
  requestAnimationFrame(varv);
})();
