/* Dext Lab — «Lavori di luce», nella sezione Lavori.
   Il marchio è fatto di punti di luce: si scioglie e compone la schermata del
   primo lavoro, poi ogni scheda scelta scioglie quella di prima nella sua.

   Lo carica main.js quando la sezione si avvicina, e mai con movimento ridotto o
   risparmio dati. È solo una mano di colore sopra la pagina: schede, link e
   immagini restano quelli veri, la tela non prende il puntatore, e se qualcosa
   non va (niente WebGL, scheda grafica lenta o persa) si toglie e basta. */
(function () {
  'use strict';

  const consolle = document.querySelector('[data-punti]');
  const palco = consolle?.querySelector('.work-stage');
  if (!palco) return;

  const pannelli = [...palco.querySelectorAll('.lavoro')];
  const schermi = pannelli.map((p) => p.querySelector('.work-screen'));
  const foto = pannelli.map((p) => p.querySelector('.work-screen img'));
  const menoMoto = window.matchMedia('(prefers-reduced-motion: reduce)');

  const stretto = window.matchMedia('(max-width: 880px)').matches;
  const COL = stretto ? 128 : 200;
  const RIG = stretto ? 80 : 125;
  const N = COL * RIG;
  const DURATA = 2100; // il volo
  const MARCHIO = 1100; // quanto resta fermo il marchio prima di sciogliersi
  const NITIDA = 350; // dai punti all'immagine vera
  const RAGGIO = 92; // il buco sotto il puntatore, in px
  const LOGO = -1;

  const VERTICI = `
    attribute vec2 uv; attribute vec3 caso; attribute vec2 marchio;
    uniform vec4 riq; uniform vec2 tela, topo;
    uniform float p, t, daLogo, forza, dpr, nitida;
    varying vec2 vuv; varying float vp, vlogo, vluce, vg, vis;
    void main(){
      vg = clamp(mix(uv.x*.6 + uv.y*.4, .5 + (marchio.x + marchio.y*.35)*.95, daLogo*(1. - p)), 0., 1.);
      float r = clamp(p*1.75 - (uv.x*.45 + caso.x*.3), 0., 1.);
      float e = r*r*r*(r*(r*6. - 15.) + 10.);
      float volo = sin(3.14159*r);
      vec2 cella = riq.xy + uv*riq.zw;
      vec2 c = riq.xy + riq.zw*.5;
      float lato = min(riq.z, riq.w);
      vec2 m = c + marchio*lato*.92 + lato*.006*vec2(sin(t*1.3 + caso.y*40.), cos(t*1.1 + caso.z*40.));
      vec2 q = mix(mix(cella, m, daLogo), cella, e);
      vec2 v = q - c;
      float g = volo*(1.1 + caso.y*1.5);
      q = c + mix(v, mat2(cos(g), -sin(g), sin(g), cos(g))*v*(1. + .55*caso.z), volo);
      q += volo*lato*.16*vec2(sin(q.y*.011 + t*1.7 + caso.x*3.), cos(q.x*.009 - t*1.4 + caso.y*3.));
      vec2 d = q - topo; float dist = length(d) + .001; float raggio = ${RAGGIO}.*dpr;
      float spinta = forza*smoothstep(raggio, 0., dist);
      q += d/dist*spinta*raggio*(.55 + caso.x*.6);
      // A immagine nitida restano solo i punti attorno al puntatore.
      vis = mix(1., forza*smoothstep(raggio*1.3, raggio*.9, dist), nitida);
      vec2 k = q/tela*2. - 1.;
      gl_Position = vis < .01 ? vec4(2., 2., 2., 1.) : vec4(k.x, -k.y, 0., 1.);
      float logo = daLogo*(1. - e);
      gl_PointSize = mix(mix(riq.z/${COL}.*1.12, 2.3*dpr, logo), 2.2*dpr + caso.z*1.6*dpr, max(volo, spinta*.8));
      vuv = uv; vp = e; vlogo = logo; vluce = max(volo, logo);
    }`;
  const FRAMMENTI = `
    precision mediump float;
    varying vec2 vuv; varying float vp, vlogo, vluce, vg, vis;
    uniform sampler2D ta, tb;
    void main(){
      vec3 c = mix(texture2D(ta, vuv).rgb, texture2D(tb, vuv).rgb, vp);
      vec3 g = vg < .5 ? mix(vec3(.25,.66,.84), vec3(.33,.79,.78), vg*2.) : mix(vec3(.33,.79,.78), vec3(.60,.90,.62), vg*2. - 1.);
      c = mix(c, max(c*1.25, g), vluce*.72);
      c = mix(c, g, vlogo*.85);
      float tondo = 1. - smoothstep(.36, .5, length(gl_PointCoord - .5));
      gl_FragColor = vec4(c, 1.)*mix(1., tondo, clamp(vluce*3., 0., 1.))*vis;
    }`;

  let tela, gl, u, trame;
  let spento = false;
  let pronto = false;
  let inVista = false;
  let scelto = false; // il visitatore ha già aperto una scheda: niente apertura col marchio
  let attuale = 0;
  let volo = null; // { da, a, inizio, nitidaDa }
  let raf = 0;
  let mx = -999;
  let my = -999;
  let sopra = false;
  let forza = 0;
  let misura = { ultimo: 0, somma: 0, quanti: 0, interrotta: false, fatta: false };

  /** Si torna alle immagini ferme, per il resto della visita. */
  function spegni() {
    spento = true;
    volo = null;
    cancelAnimationFrame(raf);
    raf = 0;
    palco.classList.remove('punti-volo');
    foto.forEach((i) => i?.style.removeProperty('--r'));
    tela?.remove();
  }

  /* ---- Preparazione ---------------------------------------------------------- */

  async function bitmap(src) {
    const r = await fetch(src);
    if (!r.ok) throw new Error(`${src}: ${r.status}`);
    return createImageBitmap(await r.blob());
  }

  /** Un posto dentro il marchio per ogni punto, contando i pixel pieni del logo. */
  async function marchio() {
    const logo = await bitmap(consolle.dataset.logo);
    const w = Math.round(logo.width * 0.415); // il segno, senza la scritta
    const h = logo.height;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(logo, 0, 0);
    const px = x.getImageData(0, 0, w, h).data;
    const pieni = [];
    for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 140) pieni.push(i);
    if (!pieni.length) throw new Error('logo vuoto');
    const posti = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const k = pieni[(Math.random() * pieni.length) | 0];
      posti[i * 2] = ((k % w) + Math.random() - w / 2) / h;
      posti[i * 2 + 1] = (((k / w) | 0) + Math.random() - h / 2) / h;
    }
    return posti;
  }

  async function prepara() {
    tela = document.createElement('canvas');
    tela.className = 'work-punti';
    tela.setAttribute('aria-hidden', 'true');
    gl = tela.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) throw new Error('niente WebGL');
    tela.addEventListener('webglcontextlost', spegni);

    // Un lavoro senza schermata, o con una che non arriva, resta semplicemente fermo.
    const [posti, ...immagini] = await Promise.all([
      marchio(),
      ...schermi.map((s) => (s?.dataset.figura ? bitmap(s.dataset.figura).catch(() => null) : null)),
    ]);
    if (spento || gl.isContextLost()) return;

    const prog = gl.createProgram();
    for (const [tipo, testo] of [[gl.VERTEX_SHADER, VERTICI], [gl.FRAGMENT_SHADER, FRAMMENTI]]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, testo);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('shader');
    gl.useProgram(prog);

    const uv = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      uv[i * 2] = ((i % COL) + 0.5) / COL;
      uv[i * 2 + 1] = (((i / COL) | 0) + 0.5) / RIG;
    }
    const caso = new Float32Array(N * 3).map(Math.random);
    for (const [nome, dati, n] of [['uv', uv, 2], ['caso', caso, 3], ['marchio', posti, 2]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, dati, gl.STATIC_DRAW);
      const k = gl.getAttribLocation(prog, nome);
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, n, gl.FLOAT, false, 0, 0);
    }
    trame = immagini.map((img) => {
      if (!img) return null;
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      return x;
    });
    u = {};
    for (const k of ['riq', 'tela', 'topo', 'p', 't', 'daLogo', 'forza', 'dpr', 'nitida', 'ta', 'tb']) {
      u[k] = gl.getUniformLocation(prog, k);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    palco.append(tela);
    pronto = true;
  }

  /* ---- Il disegno -------------------------------------------------------------- */

  function vola(da, a, attesa) {
    volo = { da, a, inizio: performance.now() + attesa, nitidaDa: 0, atterrato: false };
    if (!misura.fatta) misura = { ultimo: 0, somma: 0, quanti: 0, interrotta: false, fatta: false };
    palco.classList.add('punti-volo');
    gira();
  }

  /** I punti sono al loro posto: si aspetta l'immagine vera e le si lascia il campo. */
  function atterra(questo) {
    questo.atterrato = true;
    const img = foto[questo.a];
    (img?.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => {
      if (volo !== questo || spento) return;
      questo.nitidaDa = performance.now();
      palco.classList.remove('punti-volo');
      gira();
    });
    /* Il primo volo intero dice se questa scheda grafica regge: sopra i 40 ms a
       fotogramma, o con una manciata di fotogrammi in tutto, basta così. */
    if (!misura.fatta && !misura.interrotta) {
      misura.fatta = true;
      if (misura.quanti <= 10 || misura.somma / misura.quanti > 40) spegni();
    }
  }

  function disegna(ora) {
    raf = 0;
    if (spento || !pronto || !volo || !inVista) return;
    if (!misura.fatta && misura.ultimo && ora > volo.inizio) {
      misura.somma += ora - misura.ultimo;
      misura.quanti += 1;
    }
    misura.ultimo = ora;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const s = palco.getBoundingClientRect();
    const q = schermi[volo.a].getBoundingClientRect();
    const w = Math.round(s.width * dpr);
    const h = Math.round(s.height * dpr);
    if (tela.width !== w || tela.height !== h) {
      tela.width = w;
      tela.height = h;
    }
    const p = Math.min(1, Math.max(0, (ora - volo.inizio) / DURATA));
    const nitida = volo.nitidaDa ? Math.min(1, Math.max(0, (ora - volo.nitidaDa) / NITIDA)) : 0;
    forza += ((sopra ? 1 : 0) - forza) * 0.14;
    if (!sopra && forza < 0.004) forza = 0;

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(u.riq, (q.left - s.left) * dpr, (q.top - s.top) * dpr, q.width * dpr, q.height * dpr);
    gl.uniform2f(u.tela, w, h);
    gl.uniform2f(u.topo, (q.left - s.left + mx) * dpr, (q.top - s.top + my) * dpr);
    gl.uniform1f(u.p, p);
    gl.uniform1f(u.t, (ora / 1000) % 1000);
    gl.uniform1f(u.daLogo, volo.da === LOGO ? 1 : 0);
    gl.uniform1f(u.forza, forza);
    gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.nitida, nitida);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, trame[volo.da === LOGO ? volo.a : volo.da]);
    gl.uniform1i(u.ta, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, trame[volo.a]);
    gl.uniform1i(u.tb, 1);
    gl.drawArrays(gl.POINTS, 0, N);

    const img = foto[volo.a];
    img?.style.setProperty('--x', `${mx}px`);
    img?.style.setProperty('--y', `${my}px`);
    img?.style.setProperty('--r', `${(forza * RAGGIO).toFixed(1)}px`);

    if (p === 1 && !volo.atterrato) atterra(volo);
    // A immagine composta e senza nessuno sopra non c'è niente da ridisegnare.
    if (nitida < 1 || sopra || forza > 0) gira();
  }
  function gira() {
    if (!raf && !spento && pronto && volo && inVista) raf = requestAnimationFrame(disegna);
  }

  /* ---- Quando si muove ---------------------------------------------------------- */

  consolle.addEventListener('lavoro', (e) => {
    const { da, a } = e.detail;
    attuale = a;
    scelto = true;
    if (!pronto || spento) return;
    foto.forEach((i) => i?.style.removeProperty('--r'));
    if (da !== a && trame[da] && trame[a]) return vola(da, a, 0);
    // Senza le due immagini non c'è volo: si pulisce la tela e si vede la scheda.
    volo = null;
    palco.classList.remove('punti-volo');
    gl.clear(gl.COLOR_BUFFER_BIT);
  });

  pannelli.forEach((_, i) => {
    schermi[i]?.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || spento) return;
      const q = schermi[i].getBoundingClientRect();
      mx = e.clientX - q.left;
      my = e.clientY - q.top;
      sopra = true;
      gira();
    });
    schermi[i]?.addEventListener('pointerleave', () => (sopra = false));
  });

  menoMoto.addEventListener('change', () => menoMoto.matches && spegni());
  // Fuori vista o in secondo piano i fotogrammi mancano senza che sia lentezza.
  document.addEventListener('visibilitychange', () => document.hidden && (misura.interrotta = true));

  /* L'apertura col marchio si fa solo se tutto è pronto entro poco da quando la
     sezione compare: dopo, far sparire una schermata già letta sarebbe un dispetto. */
  let vistaDa = 0;
  function apri() {
    if (scelto || spento || !pronto || !vistaDa || volo || !trame[attuale]) return;
    if (performance.now() - vistaDa > 1200) return;
    vola(LOGO, attuale, MARCHIO);
  }
  new IntersectionObserver(
    ([v]) => {
      inVista = v.isIntersecting;
      if (!inVista) misura.interrotta = true;
      gira();
    }
  ).observe(palco);
  const primaVista = new IntersectionObserver(
    ([v]) => {
      if (!v.isIntersecting) return;
      primaVista.disconnect();
      vistaDa = performance.now();
      apri();
    },
    { threshold: 0.35 }
  );
  if (schermi[0]) primaVista.observe(schermi[0]);

  prepara().then(apri, spegni);
})();
