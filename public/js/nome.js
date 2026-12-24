/* Dext Lab — «Scrivi il nome», nella prima schermata.
   Il sito d'esempio nasce a linee, poi una lama di luce lo dipinge. Il markup dei
   siti arriva dal server (SitoEsempio.astro, nei <template>), i testi del modulo
   da src/lib/nome.ts. Il nome scritto non lascia il browser finché il visitatore
   non invia il modulo contatti, ed entra in pagina solo con textContent e value. */
(function () {
  'use strict';

  const modulo = document.getElementById('nomeModulo');
  const cantiere = document.getElementById('cantiere');
  const campo = document.getElementById('nomeCampo');
  const url = document.getElementById('nomeUrl');
  const vai = document.getElementById('nomeVai');
  const ferma = document.getElementById('nomeFerma');
  const bottoni = [...document.querySelectorAll('[data-attivita]')];
  if (!modulo || !cantiere || !campo || !url || !vai || !ferma || !bottoni.length) return;

  const MODELLI = JSON.parse(modulo.dataset.modelli);
  const menoMoto = window.matchMedia('(prefers-reduced-motion: reduce)');
  const inglese = () => document.documentElement.lang === 'en';
  const segnaposto = () => (inglese() ? 'Type the name here' : 'Scrivi qui il nome');

  let scelta = bottoni[0];
  const nome = () => campo.value.trim() || scelta.dataset.esempio;

  /* Il campo si nasconde a chi non ha JavaScript guardando la classe .js, che
     BaseLayout toglie anche quando la rete è lenta: da qui in poi il campo funziona. */
  modulo.classList.add('vivo');

  /* ---- Il cantiere ---------------------------------------------------------- */

  /** Il nome ovunque compare, con il corpo adatto alla sua lunghezza. */
  function scriviNome() {
    const n = nome();
    const parola = Math.max(...n.split(/\s+/).map((p) => p.length));
    const corpo = Math.min(6.4, 46 / Math.max(parola, 7), 100 / Math.max(n.length, 9));
    cantiere.style.setProperty('--corpo', `${corpo.toFixed(2)}em`);
    cantiere.querySelectorAll('[data-n]').forEach((el) => (el.textContent = n));
    const pulito = n.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
    url.textContent = `${pulito || 'latuaattivita'}.it`;
  }

  /** I testi dei siti d'esempio portano con sé l'inglese: il dizionario non li vede. */
  function traduci() {
    cantiere.querySelectorAll('[data-en]').forEach((el) => {
      el.dataset.it ??= el.textContent;
      el.textContent = inglese() ? el.dataset.en : el.dataset.it;
    });
  }

  function strato(classe, sito) {
    const div = document.createElement('div');
    div.className = classe;
    if (sito) div.append(sito.cloneNode(true));
    return div;
  }

  function costruisci() {
    const sito = document.querySelector(`template[data-sito="${scelta.dataset.attivita}"]`)?.content;
    if (!sito) return;
    cantiere.querySelectorAll('[data-schermo]').forEach((schermo) => {
      const linee = strato('cant-linee', sito);
      linee.querySelectorAll('[data-b]').forEach((el, i) => el.style.setProperty('--i', i));
      schermo.replaceChildren(linee, strato('cant-tinta', sito), strato('cant-lama'));
    });
    bottoni.forEach((b) => b.setAttribute('aria-pressed', String(b === scelta)));
    const gestionale = scelta.dataset.attivita === 'gestionale';
    vai.querySelector('[data-vai=sito]').hidden = gestionale;
    vai.querySelector('[data-vai=gestionale]').hidden = !gestionale;
    traduci();
    scriviNome();
    cantiere.classList.remove('dipinge');
    if (menoMoto.matches) return;
    void cantiere.offsetWidth; // senza, due scelte ravvicinate non fanno ripartire l'animazione
    cantiere.classList.add('dipinge');
  }
  cantiere.addEventListener('animationend', (e) => {
    if (e.animationName === 'cant-dipingi') cantiere.classList.remove('dipinge');
  });

  /* ---- L'esempio che va da solo ----------------------------------------------
     Un giro solo delle cinque attività, poi si ferma. Lo ferma anche il suo
     pulsante e qualunque gesto sul modulo: chi scrive non deve lottare con una
     pagina che cambia. */
  let timer = 0;
  let restano = 0;
  let inCorso = false; // resta vero anche sull'ultimo sito, quando non ne restano altri
  let inVista = true;
  new IntersectionObserver(([v]) => (inVista = v.isIntersecting)).observe(cantiere);

  function etichettaFerma() {
    ferma.querySelector('[data-ferma]').hidden = !inCorso;
    ferma.querySelector('[data-riparti]').hidden = inCorso;
  }
  function fermati() {
    clearTimeout(timer);
    restano = 0;
    inCorso = false;
    campo.placeholder = segnaposto();
    etichettaFerma();
  }
  function prossimo() {
    if (!inVista || document.hidden) {
      timer = setTimeout(prossimo, 1000);
      return;
    }
    if (restano === 0) return fermati();
    restano -= 1;
    scelta = bottoni[(bottoni.indexOf(scelta) + 1) % bottoni.length];
    costruisci();
    const testo = scelta.dataset.esempio;
    let k = 0;
    const lettera = () => {
      campo.placeholder = testo.slice(0, ++k);
      timer = setTimeout(k < testo.length ? lettera : prossimo, k < testo.length ? 70 : 4600);
    };
    lettera();
  }
  function parti(attesa) {
    if (menoMoto.matches) return;
    clearTimeout(timer);
    restano = bottoni.length;
    inCorso = true;
    ferma.hidden = false;
    etichettaFerma();
    timer = setTimeout(prossimo, attesa);
  }

  let toccato = false;
  function prendi() {
    toccato = true;
    fermati();
  }
  ferma.addEventListener('click', () => {
    if (inCorso) return prendi();
    campo.value = '';
    parti(0);
  });
  menoMoto.addEventListener('change', () => {
    if (!menoMoto.matches) return;
    fermati();
    ferma.hidden = true;
  });
  // Un nome già nel campo: scritto prima di questo script, o rimesso dal browser.
  const riprendi = () => campo.value && scriviNome();
  riprendi();
  window.addEventListener('pageshow', riprendi);
  // A pagina caricata e con calma: il primo sito è già lì, dipinto dal server.
  const avvia = () => setTimeout(() => !toccato && !campo.value && parti(0), 3500);
  if (document.readyState === 'complete') avvia();
  else window.addEventListener('load', avvia, { once: true });

  /* ---- Le scelte del visitatore ---------------------------------------------- */
  campo.addEventListener('focus', prendi);
  campo.addEventListener('input', () => {
    prendi();
    scriviNome();
  });
  bottoni.forEach((b) =>
    b.addEventListener('click', () => {
      prendi();
      scelta = b;
      costruisci();
    })
  );
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) vai.click();
  });

  /* ---- Il modulo contatti già scritto -----------------------------------------
     Si scrive solo su un campo vuoto o ancora nostro: mai sopra le parole del
     visitatore, il testo che arriva dal referto o quello del configuratore. */
  const messaggio = document.getElementById('message');
  const oggetto = document.getElementById('subject');
  const nostro = (el) => el.dataset.nomePrefill === '1';
  let mandati = null; // nome e attività al momento del clic, per il cambio di lingua

  function riempi(el, conNome, senzaNome) {
    el.value = mandati.nome ? conNome.split('{nome}').join(mandati.nome) : senzaNome;
    el.dataset.nomePrefill = '1';
    delete el.dataset.cfgPrefill;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function riempiModulo(soloNostri) {
    const m = MODELLI[mandati.attivita][inglese() ? 'en' : 'it'];
    if (nostro(messaggio) || (!soloNostri && !messaggio.value)) riempi(messaggio, m.messaggio, m.messaggioVuoto);
    if (nostro(oggetto) || (!soloNostri && !oggetto.value)) riempi(oggetto, m.oggetto, m.oggettoVuoto);
  }
  if (messaggio && oggetto) {
    [messaggio, oggetto].forEach((el) =>
      el.addEventListener('input', (e) => {
        if (e.isTrusted) delete el.dataset.nomePrefill;
      })
    );
    // A messaggio inviato il modulo si svuota: il testo non deve ricomparire.
    messaggio.form.addEventListener('reset', () => {
      mandati = null;
      [messaggio, oggetto].forEach((el) => delete el.dataset.nomePrefill);
    });
    vai.addEventListener('click', () => {
      prendi();
      // Con la richiesta del configuratore già nel modulo, il tipo l'ha scelto lui.
      if (messaggio.value && messaggio.dataset.cfgPrefill === '1') return;
      document.dispatchEvent(new CustomEvent('nomescelto'));
      if (messaggio.value && !nostro(messaggio)) return;
      mandati = { nome: campo.value.trim(), attivita: scelta.dataset.attivita };
      riempiModulo(false);
    });
  }

  document.addEventListener('langchange', () => {
    traduci();
    if (!inCorso) campo.placeholder = segnaposto();
    if (mandati) riempiModulo(true);
  });
})();
