/* Dext Lab — analisi del sito: il modulo di /analisi e l'invio del referto.

   Qui non si scrive nessun testo. i18n.js raccoglie i nodi una volta sola
   all'avvio, quindi i messaggi stanno già tutti nel markup, in due lingue, e lo
   script decide soltanto quale si vede. */
(function () {
  'use strict';

  /** Mostra un solo messaggio del gruppo; senza nome, nessuno. */
  function mostra(gruppo, nome) {
    gruppo.querySelectorAll('[data-messaggio]').forEach((p) => {
      p.hidden = p.dataset.messaggio !== nome;
    });
  }

  /** Invia e restituisce la risposta, sempre con `ok` e, se è andata male, `errore`. */
  async function invia(indirizzo, dati, attesaMassima) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), attesaMassima);
    let risposta;
    try {
      risposta = await fetch(indirizzo, { method: 'POST', body: dati, signal: stop.signal });
      const esito = await risposta.json();
      if (typeof esito?.ok === 'boolean') return esito;
      return { ok: false, errore: 'servizio' };
    } catch (e) {
      // Una risposta c'è stata ma non è la nostra (una pagina d'errore del proxy):
      // la colpa non è della connessione di chi legge.
      const arrivata = risposta && !stop.signal.aborted;
      return { ok: false, errore: arrivata ? 'servizio' : 'rete' };
    } finally {
      clearTimeout(timer);
    }
  }

  // --- /analisi

  const modulo = document.getElementById('analisi-form');
  if (modulo) {
    const pagina = modulo.closest('[data-analisi]');
    const campo = modulo.elements.url;
    const bottone = modulo.querySelector('button');
    const stato = document.getElementById('analisi-stato');
    const errore = modulo.querySelector('[data-analisi-errore]');
    const fasi = [...pagina.querySelectorAll('[data-fase]')];
    const ultima = fasi.pop();

    /* Il server risponde una volta sola, alla fine: a che punto è non si sa.
       Le righe si accendono a tempo e vogliono dire «lo sto guardando», mai
       «fatto». L'ultima invece è vera: si accende quando il referto c'è. */
    const ACCENSIONI = [0, 4, 9, 15, 22];
    const ANCORA_DOPO = 30;
    // Il server si ferma da solo dopo circa 50 secondi: oltre, la risposta è persa.
    const ATTESA_MASSIMA = 90_000;
    const ERRORI_DEL_CAMPO = [
      'vuoto', 'formato', 'schema', 'porta', 'credenziali', 'host-locale', 'host-privato',
      'irraggiungibile', 'troppi-redirect',
    ];
    let timer = [];

    function ferma() {
      timer.forEach(clearTimeout);
      timer = [];
      pagina.classList.remove('in-corso');
      [...fasi, ultima].forEach((f) => f.classList.remove('accesa'));
      bottone.disabled = false;
      campo.readOnly = false;
      mostra(stato, 'invito');
    }

    function segnala(codice) {
      ferma();
      const noto = errore.querySelector(`[data-messaggio="${CSS.escape(codice)}"]`);
      mostra(stato, null);
      mostra(errore, noto ? codice : 'servizio');
      if (ERRORI_DEL_CAMPO.includes(codice)) {
        campo.setAttribute('aria-invalid', 'true');
        campo.focus();
      }
    }

    async function analizza() {
      if (bottone.disabled) return;
      campo.removeAttribute('aria-invalid');
      mostra(errore, null);
      if (campo.value.trim() === '') return segnala('vuoto');

      const dati = new FormData(modulo);
      bottone.disabled = true;
      campo.readOnly = true;
      // Via la tastiera del telefono, che coprirebbe il riquadro.
      campo.blur();
      pagina.classList.add('in-corso');
      mostra(stato, 'attesa');
      // Sul telefono le righe che si accendono starebbero quasi tutte sotto il bordo.
      if (ultima.getBoundingClientRect().bottom > innerHeight) modulo.scrollIntoView();
      timer = fasi.map((f, i) => setTimeout(() => f.classList.add('accesa'), ACCENSIONI[i] * 1000));
      timer.push(setTimeout(() => mostra(stato, 'ancora'), ANCORA_DOPO * 1000));

      const esito = await invia('/api/analisi', dati, ATTESA_MASSIMA);
      if (!esito.ok || !esito.id) return segnala(esito.errore || 'servizio');

      timer.forEach(clearTimeout);
      [...fasi, ultima].forEach((f) => f.classList.add('accesa'));
      mostra(stato, 'pronto');
      location.assign('/analisi/' + encodeURIComponent(esito.id));
    }

    modulo.addEventListener('submit', (e) => {
      e.preventDefault();
      analizza();
    });
    // I messaggi li dà la pagina, nella lingua scelta, e non il browser nella sua.
    modulo.noValidate = true;
    // Firefox, ricaricando durante un'analisi, ripristina anche il pulsante spento.
    bottone.disabled = false;

    // Chi torna indietro dal referto può ritrovare la pagina com'era, ferma a metà.
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) ferma();
    });

    if (new URLSearchParams(location.search).has('url')) {
      /* Via l'indirizzo dalla barra: altrimenti il tasto «indietro» dal referto
         rifarebbe partire l'analisi e riporterebbe subito al referto. */
      history.replaceState(null, '', location.pathname);
      if (campo.value.trim() !== '') analizza();
    }
  }

  // --- /analisi/<id>

  const email = document.getElementById('referto-email-form');
  if (email) {
    const bottone = email.querySelector('button');
    const stato = document.getElementById('referto-email-stato');
    email.noValidate = true;
    bottone.disabled = false;

    email.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (bottone.disabled) return;
      const { email: campo, consenso_invio: consenso } = email.elements;
      mostra(stato, null);
      for (const [controllo, nome] of [[campo, 'email'], [consenso, 'consenso']]) {
        controllo.removeAttribute('aria-invalid');
        if (controllo.checkValidity()) continue;
        controllo.setAttribute('aria-invalid', 'true');
        controllo.focus();
        return mostra(stato, nome);
      }

      const dati = new FormData(email);
      bottone.disabled = true;
      email.classList.add('in-corso');
      const esito = await invia(email.action, dati, 30_000);
      bottone.disabled = false;
      email.classList.remove('in-corso');

      if (esito.ok) {
        email.reset();
        return mostra(stato, esito.inviata === true ? 'inviata' : 'non-inviata');
      }
      const noto = [...stato.children].some((p) => p.dataset.messaggio === esito.errore);
      mostra(stato, noto ? esito.errore : 'servizio');
    });

    /* Su carta il «cosa rischi» si deve leggere tutto, anche dove è chiuso. Il CSS
       ci prova da solo, ma non tutti i browser glielo lasciano fare. */
    let chiusi = [];
    window.addEventListener('beforeprint', () => {
      chiusi = [...document.querySelectorAll('.rf-punto details:not([open])')];
      chiusi.forEach((d) => (d.open = true));
    });
    window.addEventListener('afterprint', () => {
      chiusi.forEach((d) => (d.open = false));
      chiusi = [];
    });
  }
})();
