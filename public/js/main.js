/* Dext Lab — interactions */
(function () {
  'use strict';

  /* Spegne il cane da guardia acceso dallo script inline nel <head>: da qui in
     poi c'è qualcuno che sa scoprire le sezioni .reveal. Prima riga del file,
     perché deve valere anche se qualcosa più sotto solleva un'eccezione. */
  document.documentElement.dataset.js = 'on';

  /* Una sola interrogazione per tutto il file, e si conserva l'oggetto invece
     del booleano: .matches va letto al momento dell'uso, così se il visitatore
     cambia l'impostazione a pagina aperta le animazioni successive la
     rispettano senza bisogno di ricaricare. */
  const menoMoto = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* Animazioni ferme fuori schermo. Le sezioni hanno animazioni CSS infinite
     (orbite, anelli, mappa dell'hero, titoli in gradiente) che giravano per
     tutta la visita anche senza nessuno a guardarle: ridisegni a ogni
     fotogramma. Con .fuori-vista lo stile le mette in pausa (style.css). */
  const vista = new IntersectionObserver(
    (voci) => voci.forEach((v) => v.target.classList.toggle('fuori-vista', !v.isIntersecting)),
    { rootMargin: '100px 0px' }
  );
  document.querySelectorAll('section, footer').forEach((s) => vista.observe(s));

  /* hero mouse spotlight */
  const hero = document.getElementById('hero');
  const heroSpot = document.getElementById('heroSpot');
  if (hero && heroSpot) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      heroSpot.style.setProperty('--mx', e.clientX - r.left + 'px');
      heroSpot.style.setProperty('--my', e.clientY - r.top + 'px');
    });
  }

  /* Siti dell'hero
     ---------------
     Senza JavaScript si vede il primo sito, con il suo link: basta. Con lo
     script le voci diventano schede, con frecce, Home ed End da tastiera. Gli
     id hanno un prefisso loro per non scontrarsi con quelli della vetrina. */
  document.querySelectorAll('[data-hero-siti]').forEach((box) => {
    const nav = box.querySelector('.siti-nav');
    const tabs = [...box.querySelectorAll('[data-siti-tab]')];
    const panels = [...box.querySelectorAll('[data-siti-panel]')];
    if (!nav || tabs.length !== panels.length) return;
    nav.setAttribute('role', 'tablist');
    const activate = (index, moveFocus) => {
      const next = (index + tabs.length) % tabs.length;
      tabs.forEach((tab, i) => {
        const active = i === next;
        tab.id = `siti-tab-${i + 1}`;
        panels[i].id = `siti-panel-${i + 1}`;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', String(active));
        tab.setAttribute('aria-controls', panels[i].id);
        tab.tabIndex = active ? 0 : -1;
        tab.classList.toggle('is-active', active);
        panels[i].setAttribute('role', 'tabpanel');
        panels[i].setAttribute('aria-labelledby', tab.id);
        panels[i].hidden = !active;
      });
      if (moveFocus) tabs[next].focus();
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(index, false));
      tab.addEventListener('keydown', (event) => {
        const keys = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: tabs.length - 1 };
        if (!(event.key in keys)) return;
        event.preventDefault();
        activate(keys[event.key], true);
      });
    });
    activate(0, false);
  });

  /* Vetrina lavori
     ---------------
     I pannelli sono tutti nel documento e restano tali senza JavaScript. Quando
     lo script è disponibile, la lista diventa un controllo a schede: frecce,
     Home ed End funzionano da tastiera e il focus segue la scelta. */
  document.querySelectorAll('[data-work-console]').forEach((consoleEl) => {
    const nav = consoleEl.querySelector('.work-nav');
    const tabs = [...consoleEl.querySelectorAll('[data-work-tab]')];
    const panels = [...consoleEl.querySelectorAll('.work-stage > .lavoro')];
    if (!nav || !tabs.length || tabs.length !== panels.length) return;

    nav.setAttribute('role', 'tablist');
    const activate = (index, moveFocus) => {
      const next = (index + tabs.length) % tabs.length;
      tabs.forEach((tab, i) => {
        const active = i === next;
        panels[i].id = `work-panel-${i + 1}`;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', String(active));
        tab.setAttribute('aria-controls', panels[i].id);
        tab.tabIndex = active ? 0 : -1;
        panels[i].hidden = !active;
        panels[i].setAttribute('role', 'tabpanel');
        panels[i].setAttribute('aria-labelledby', `work-tab-${i + 1}`);
        tab.id = `work-tab-${i + 1}`;
      });

      const panel = panels[next];
      panel.classList.remove('is-entering');
      if (!menoMoto.matches) requestAnimationFrame(() => panel.classList.add('is-entering'));
      if (moveFocus) {
        tabs[next].scrollIntoView({ behavior: menoMoto.matches ? 'auto' : 'smooth', block: 'nearest', inline: 'nearest' });
        tabs[next].focus();
      }
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(index, false));
      tab.addEventListener('keydown', (event) => {
        let next = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = index + 1;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = index - 1;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        if (next === null) return;
        event.preventDefault();
        activate(next, true);
      });
    });

    /* Il movimento segue soltanto un puntatore preciso. Su touch non serve e
       con movimento ridotto attivo la finestra resta perfettamente ferma. */
    if (!menoMoto.matches && window.matchMedia('(pointer:fine)').matches) {
      consoleEl.querySelectorAll('.work-preview').forEach((preview) => {
        preview.addEventListener('pointermove', (event) => {
          const box = preview.getBoundingClientRect();
          const x = (event.clientX - box.left) / box.width - 0.5;
          const y = (event.clientY - box.top) / box.height - 0.5;
          preview.style.setProperty('--work-rx', `${(-y * 4).toFixed(2)}deg`);
          preview.style.setProperty('--work-ry', `${(x * 5).toFixed(2)}deg`);
        });
        preview.addEventListener('pointerleave', () => {
          preview.style.setProperty('--work-rx', '0deg');
          preview.style.setProperty('--work-ry', '0deg');
        });
      });
    }

    consoleEl.classList.add('is-ready');
    activate(0, false);
  });

  /* Le superfici del resto della landing seguono il puntatore con una luce
     minima. È progressiva: senza JS resta solo il CSS, e con touch non serve. */
  if (!menoMoto.matches && window.matchMedia('(pointer:fine)').matches) {
    document.querySelectorAll('[data-spotlight]').forEach((surface) => {
      surface.addEventListener('pointermove', (event) => {
        const r = surface.getBoundingClientRect();
        surface.style.setProperty('--spot-x', `${(event.clientX - r.left).toFixed(1)}px`);
        surface.style.setProperty('--spot-y', `${(event.clientY - r.top).toFixed(1)}px`);
      });
      surface.addEventListener('pointerleave', () => {
        surface.style.setProperty('--spot-x', '50%');
        surface.style.setProperty('--spot-y', '50%');
      });
    });
  }

  /* alveare: profondità sullo scorrimento
     ---------------------------------------
     Gli esagoni salgono mentre scendi, ognuno a una velocità sua, e rientrano
     dal basso quando escono dall'alto: lo strato è fixed, quindi ventuno
     bastano per tutta la pagina invece di doverne mettere uno ogni schermata.

     Il resto (l'accensione a turno) è un'animazione CSS che muove solo
     l'opacità: qui si tocca solo transform, così le due non si sovrappongono
     sulla stessa proprietà. */
  const esagoni = [...document.querySelectorAll('#bgAlveare .esa')].map((e) => ({
    e,
    prof: Number(e.dataset.prof) || 0.5,
    passo: Number(e.dataset.passo) || 0,
  }));
  // Il ciclo è più alto della finestra di 300px, così il salto da sotto a sopra
  // avviene fuori dallo schermo e non si vede mai un esagono teletrasportarsi.
  // Calcolato alla prima necessità e non all'avvio: leggere innerHeight mentre
  // la pagina è ancora in costruzione costringeva il browser a impaginare
  // tutto dentro lo script (Lighthouse: reflow forzato da 418ms).
  let ciclo = 0;
  const muoviAlveare = () => {
    if (!ciclo) ciclo = window.innerHeight + 300;
    const y = window.scrollY;
    for (const s of esagoni) {
      // Modulo positivo: in JS (-5 % 3) fa -2, e un esagono con offset negativo
      // se ne andrebbe invece di rientrare dal basso.
      const g = (((s.passo * ciclo - y * s.prof * 0.24) % ciclo) + ciclo) % ciclo;
      s.e.style.transform = 'translate3d(0,' + (g - 150).toFixed(1) + 'px,0)';
    }
  };

  /* il peso del titolo dell'hero è un asse, non un gradino
     -----------------------------------------------------
     Space Grotesk è un carattere variabile e da quando lo serviamo noi si può
     chiedere un peso a metà strada: qui il titolo parte pieno e si alleggerisce
     mentre esce di scena. Cambia la forma delle lettere, non la loro posizione.

     Due limiti rispettati: si aggiorna solo finché l'hero è a schermo — dopo la
     prima schermata non c'è più niente da muovere — e non parte affatto con
     movimento ridotto attivo, perché è comunque un'animazione. */
  const titolo = document.querySelector('.hero-title');
  const PESO_PIENO = 700;
  const PESO_MAGRO = 450;
  const muoviPeso = () => {
    const alto = window.innerHeight;
    const q = Math.min(1, window.scrollY / alto);
    titolo.style.setProperty('--w', Math.round(PESO_PIENO - q * (PESO_PIENO - PESO_MAGRO)));
  };

  /* la linea del processo avanza mentre scendi
     ------------------------------------------
     Quattro tappe, quattro scatti: la barra si ferma su una tappa prima di
     passare alla successiva, come un passo che si completa. Guidata dalla
     posizione della sezione nella finestra, non da un timer: è il visitatore
     che avanza, non un'animazione che gira per conto suo. */
  const passi = document.querySelector('.steps');
  const tappe = passi ? [...passi.querySelectorAll('.step')] : [];
  const muoviProcesso = () => {
    const r = passi.getBoundingClientRect();
    const alto = window.innerHeight;
    // 0 quando la sezione entra dal basso, 1 quando esce dall'alto.
    const q = Math.max(0, Math.min(0.999, (alto - r.top) / (alto + r.height)));
    const quale = Math.floor(q * tappe.length);
    passi.style.setProperty('--avanzamento', (quale + 1) * (100 / tappe.length) + '%');
    tappe.forEach((t, i) => t.classList.toggle('viva', i <= quale));
  };

  /* il nastro delle competenze segue la mano
     ----------------------------------------
     Scorreva a velocità fissa, cioè indifferente a chi guarda. Ora ha una base
     costante più una spinta che arriva dallo scorrimento e si esaurisce da sé:
     accelera mentre scendi, rallenta quando ti fermi.

     La transform la scrive il JS, quindi l'animazione CSS va spenta (classe
     .a-mano): due cose sulla stessa proprietà si sovrascrivono a vicenda. Senza
     JS, o con movimento ridotto, la classe non si mette e resta l'animazione CSS
     — che è un ripiego perfettamente valido, non un degrado.

     Il ciclo è metà degli elementi PIÙ un divario: fra le due copie della lista
     ce n'è uno in più, e ignorarlo fa saltare il nastro a ogni giro. */
  const nastro = document.querySelector('.marquee-track');
  let nastroPos = 0;
  let nastroCiclo = 1;
  let spintaNastro = 0;
  let ultimoY = window.scrollY;
  const misuraNastro = () => {
    const divario = parseFloat(getComputedStyle(nastro).columnGap) || 0;
    nastroCiclo = (nastro.scrollWidth + divario) / 2 || 1;
  };
  if (nastro && !menoMoto.matches) {
    nastro.classList.add('a-mano');
    // Misurato la prima volta che si vede, non all'avvio: il nastro sta in una
    // sezione lontana, e leggerne la larghezza costringerebbe il browser a
    // impaginarla subito (le sezioni lontane si impaginano solo quando servono).
    let nastroMisurato = false;
    window.addEventListener('resize', misuraNastro, { passive: true });
    let nastroRaf = null;
    const giraNastro = () => {
      // Se il movimento ridotto viene attivato a pagina aperta si restituisce il
      // nastro al CSS invece di continuare a spingerlo.
      if (menoMoto.matches) {
        nastro.classList.remove('a-mano');
        nastro.style.transform = '';
        nastroRaf = null;
        return;
      }
      nastroPos = (nastroPos + 0.35 + spintaNastro * 0.14) % nastroCiclo;
      nastro.style.transform = 'translateX(' + -nastroPos.toFixed(1) + 'px)';
      spintaNastro *= 0.9;
      nastroRaf = requestAnimationFrame(giraNastro);
    };
    // Gira solo quando si vede: prima il ciclo restava acceso a ogni
    // fotogramma per tutta la visita, anche con il nastro fuori schermo.
    new IntersectionObserver(([voce]) => {
      if (voce.isIntersecting) {
        if (!nastroMisurato) {
          misuraNastro();
          nastroMisurato = true;
        }
        if (nastroRaf === null) nastroRaf = requestAnimationFrame(giraNastro);
      } else if (nastroRaf !== null) {
        cancelAnimationFrame(nastroRaf);
        nastroRaf = null;
      }
    }).observe(nastro);
  }

  /* Tempo di risposta nel pannello del footer: quello vero di questa richiesta,
     letto dalle misure di navigazione del browser. Se il browser non le espone
     — o il valore è zero, come da file:// — la voce dice che qui non si misura,
     invece di mostrare uno zero che sembrerebbe finto. */
  const statoMs = document.getElementById('statoMs');
  if (statoMs) {
    const nav0 = performance.getEntriesByType('navigation')[0];
    const ms = nav0 ? Math.round(nav0.responseStart - nav0.requestStart) : 0;
    statoMs.textContent = ms > 0 ? ms + ' ms' : 'non misurata';
  }

  /* nav scroll state + scroll progress bar */
  const nav = document.getElementById('nav');
  const progress = document.getElementById('scrollProgress');
  let attesaScroll = false;
  const onScroll = () => {
    nav.classList.toggle('scrolled', window.scrollY > 30);
    if (progress) {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + '%';
    }
    // L'alveare si aggiorna al fotogramma successivo e non a ogni evento di
    // scroll: gli eventi arrivano più spesso dei fotogrammi, e ventuno scritture
    // di stile ripetute per niente sono il modo classico di rendere legnoso lo
    // scorrimento.
    if (!menoMoto.matches && !attesaScroll) {
      attesaScroll = true;
      requestAnimationFrame(() => {
        attesaScroll = false;
        if (esagoni.length) muoviAlveare();
        if (tappe.length) muoviProcesso();
        // Quanto si è spostata la pagina da questo fotogramma al precedente, con
        // un tetto: un salto d'ancora sposta di migliaia di pixel in un colpo, e
        // senza tetto il nastro partirebbe come una fionda.
        if (nastro) {
          spintaNastro = Math.min(Math.abs(window.scrollY - ultimoY), 60);
          ultimoY = window.scrollY;
        }
        // Il peso del titolo si ferma dopo la prima schermata: oltre, il titolo
        // non è più in vista e riscrivere la variabile costerebbe un ridisegno
        // di testo per niente.
        if (titolo && window.scrollY <= window.innerHeight) muoviPeso();
      });
    }
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener(
    'resize',
    () => {
      ciclo = window.innerHeight + 300;
      if (!menoMoto.matches) muoviAlveare();
    },
    { passive: true }
  );

  /* mobile menu */
  const toggle = document.getElementById('navToggle');
  const links = document.getElementById('navLinks');
  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  links.querySelectorAll('a').forEach((a) =>
    a.addEventListener('click', () => {
      links.classList.remove('open');
      toggle.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    })
  );

  /* il segnale arriva prima di te
     -----------------------------
     Al clic su una voce del menu, la sezione di destinazione si annuncia quando
     lo scorrimento è finito. Il momento giusto lo dà l'evento scrollend dove
     esiste; dove non esiste si ripiega su un ritardo fisso, che è impreciso ma
     non sbagliato — lo scorrimento morbido del browser dura più o meno quello.

     L'attesa è UNA sola per tutta la pagina, e ogni clic annulla quella
     precedente. Con un ascoltatore per clic, due clic ravvicinati si pestavano i
     piedi: l'attesa del primo scattava durante il secondo e annunciava la
     sezione sbagliata, oppure consumava l'evento e il secondo non si annunciava
     affatto. Verificato: succedeva.

     Non parte con movimento ridotto attivo: è un'animazione, e chi ha chiesto di
     non vederne non deve vederla nemmeno quando è utile. */
  let attesaArrivo = null;
  const scordaAttesa = () => {
    if (!attesaArrivo) return;
    window.removeEventListener('scrollend', attesaArrivo.alFine);
    clearTimeout(attesaArrivo.rete);
    attesaArrivo = null;
  };
  const annuncia = (sezione) => {
    scordaAttesa();
    if (!sezione || menoMoto.matches) return;
    sezione.classList.remove('arrivo');
    // Leggere offsetWidth forza il ricalcolo: senza, un secondo clic ravvicinato
    // sulla stessa voce non farebbe ripartire l'animazione.
    void sezione.offsetWidth;
    sezione.classList.add('arrivo');
    clearTimeout(sezione._pulizia);
    sezione._pulizia = setTimeout(() => sezione.classList.remove('arrivo'), 1300);
  };
  // Anche i trattini dell'indice: portano dove portano le voci di menu, quindi
  // devono annunciare l'arrivo allo stesso modo. Un salto che dice dove ti ha
  // messo e un salto muto sulla stessa pagina sono un'incoerenza che si nota.
  const ancore = '.nav-links a[href^="#"], .footer-links a[href^="#"], .indice a[href^="#"]';
  document.querySelectorAll(ancore).forEach((a) => {
    a.addEventListener('click', () => {
      const sezione = document.querySelector(a.getAttribute('href'));
      if (!sezione || menoMoto.matches) return;
      scordaAttesa();
      const alFine = () => annuncia(sezione);
      // La rete di sicurezza serve quando il salto è così breve che non parte
      // nessuno scorrimento: scrollend non arriverebbe mai.
      const rete = setTimeout(alFine, 'onscrollend' in window ? 1200 : 620);
      attesaArrivo = { alFine, rete };
      if ('onscrollend' in window) window.addEventListener('scrollend', alFine, { once: true });
    });
  });

  /* reveal on scroll */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e, i) => {
          if (e.isIntersecting) {
            setTimeout(() => e.target.classList.add('in'), (i % 4) * 80);
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  /* la cucitura di ogni sezione si disegna all'ingresso
     ----------------------------------------------------
     Un osservatore a parte da quello dei .reveal, e non un pezzo di quello:
     i .reveal sono i blocchi INTERNI (la testata, le schede, il riquadro), e la
     riga va disegnata quando entra la sezione, che è un altro elemento e un
     altro momento. Una volta disegnata resta: non si osserva più. */
  const sezioniPagina = document.querySelectorAll('.section');
  if ('IntersectionObserver' in window) {
    const so = new IntersectionObserver(
      (voci) => {
        voci.forEach((v) => {
          if (!v.isIntersecting) return;
          v.target.classList.add('entrata');
          so.unobserve(v.target);
        });
      },
      { threshold: 0, rootMargin: '0px 0px -60px 0px' }
    );
    sezioniPagina.forEach((s) => so.observe(s));
  } else {
    sezioniPagina.forEach((s) => s.classList.add('entrata'));
  }

  /* indice di lettura sul bordo destro
     ----------------------------------
     I trattini sono link resi dal server e funzionano da soli; qui si aggiunge
     solo quale sia quello attivo. Il criterio è la sezione che contiene la metà
     della finestra: sceglierla in base a «la prima visibile» faceva accendere
     due trattini insieme al confine, e in base al bordo alto faceva accendere la
     successiva mentre si stava ancora leggendo la precedente. */
  const indice = document.getElementById('indice');
  if (indice) {
    const voci = [...indice.querySelectorAll('a[data-sez]')]
      .map((a) => ({ a, sez: document.getElementById(a.dataset.sez) }))
      .filter((v) => v.sez);
    let accesa = null;
    const segnaIndice = () => {
      const meta = window.scrollY + window.innerHeight / 2;
      let vinta = voci[0];
      for (const v of voci) if (v.sez.offsetTop <= meta) vinta = v;
      if (!vinta || vinta === accesa) return;
      if (accesa) accesa.a.removeAttribute('aria-current');
      vinta.a.setAttribute('aria-current', 'true');
      accesa = vinta;
    };
    segnaIndice();
    window.addEventListener('scroll', segnaIndice, { passive: true });
    window.addEventListener('resize', segnaIndice, { passive: true });
  }

  /* le domande si aprono una per volta
     ----------------------------------
     L'altezza la anima il CSS su ::details-content (vedi il commento là).
     Qui c'è solo la parte che il CSS non può fare: chiudere le altre. Con
     quattro risposte aperte insieme la sezione diventava un muro di testo, e
     l'altezza della pagina cambiava sotto le dita mentre si leggeva. */
  const domande = [...document.querySelectorAll('.faq-item')];
  domande.forEach((d) =>
    d.addEventListener('toggle', () => {
      if (!d.open) return;
      domande.forEach((altra) => {
        if (altra !== d) altra.open = false;
      });
    })
  );

  /* La mappa dei risultati funziona come un vero tab panel. Click, frecce e
     Home/End portano allo stesso contenuto; nessun cambio automatico mentre si
     legge. */
  const impactLab = document.querySelector('[data-impact-lab]');
  if (impactLab) {
    const tabs = [...impactLab.querySelectorAll('[data-impact-tab]')];
    const panels = [...impactLab.querySelectorAll('[data-impact-panel]')];
    const apriRisultato = (tab, portaFocus = false) => {
      const id = tab.dataset.impactTab;
      tabs.forEach((voce) => {
        const attiva = voce === tab;
        voce.classList.toggle('is-active', attiva);
        voce.setAttribute('aria-selected', String(attiva));
        voce.tabIndex = attiva ? 0 : -1;
      });
      panels.forEach((pannello) => {
        const attivo = pannello.dataset.impactPanel === id;
        pannello.hidden = !attivo;
        pannello.classList.toggle('is-active', attivo);
      });
      if (portaFocus) tab.focus();
    };

    tabs.forEach((tab, indice) => {
      tab.addEventListener('click', () => apriRisultato(tab));
      tab.addEventListener('keydown', (e) => {
        let prossimo = indice;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') prossimo = (indice + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') prossimo = (indice - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') prossimo = 0;
        else if (e.key === 'End') prossimo = tabs.length - 1;
        else return;
        e.preventDefault();
        apriRisultato(tabs[prossimo], true);
      });
    });
    apriRisultato(tabs[0]);
  }

  /* card cursor glow */
  document.querySelectorAll('.card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', e.clientX - r.left + 'px');
      card.style.setProperty('--my', e.clientY - r.top + 'px');
    });
  });

  /* hero rotating words */
  const rotator = document.getElementById('rotator');
  if (rotator) {
    const WORDS = {
      it: ['prodotti digitali', 'siti web', 'web app', 'e-commerce'],
      en: ['digital products', 'websites', 'web apps', 'e-commerce'],
    };
    const words = () => WORDS[document.documentElement.lang === 'en' ? 'en' : 'it'];
    let ri = 0;
    const swap = () => {
      rotator.classList.add('rot-out');
      setTimeout(() => {
        ri = (ri + 1) % words().length;
        rotator.textContent = words()[ri];
        rotator.classList.remove('rot-out');
      }, 350);
    };
    setInterval(swap, 2600);
    document.addEventListener('langchange', () => {
      rotator.textContent = words()[ri % words().length];
    });
  }

  /* sfondo: tracce di segnale sulle linee della griglia
     ---------------------------------------------------
     Le tracce nascono sulle stesse linee di .bg-grid (passo 54px) e scorrono
     con una coda che sfuma, come un segnale su un circuito stampato: è il
     motivo del logo, non un effetto preso a caso.

     Scelte fatte per non pagarla in prestazioni, perché questo gira su ogni
     pagina e per sempre:
     - canvas invece di quindici nodi animati nel DOM;
     - densità proporzionale all'area, quindi su telefono sono un terzo;
     - disegno fermo quando la scheda non è visibile;
     - niente del tutto con movimento ridotto attivo;
     - niente su schermi stretti: a quella misura si vedeva appena, e un
       disegno a ogni fotogramma su tutto lo schermo è batteria spesa per niente;
     - 30 fotogrammi al secondo, e partenza solo a caricamento finito. */
  const tele = document.getElementById('bgTraces');
  const schermoStretto = window.matchMedia('(max-width: 780px)').matches;
  if (tele && !menoMoto.matches && !schermoStretto) {
    const ctx = tele.getContext('2d');
    const PASSO = 54; // combacia con background-size di .bg-grid
    const TINTE = ['84,201,200', '139,216,158', '63,169,214'];
    let W = 0;
    let H = 0;
    let tracce = [];
    let raf = null;
    let ultimo = 0;

    /**
     * Una traccia è un agente che cammina sulla griglia e agli incroci può
     * svoltare, come chi instrada le piste su un circuito stampato. Prima
     * correvano soltanto in linea retta.
     *
     * La coda è una breve storia di punti e non un velo steso sul fondo:
     * velare vorrebbe dire riempire il canvas a ogni fotogramma, e sotto c'è
     * la griglia, che verrebbe coperta.
     *
     * I punti si campionano ogni PASSO_SCIA pixel percorsi, non a ogni
     * fotogramma: un agente avanza meno di un pixel per fotogramma, quindi
     * dodici punti presi a tempo coprivano sei pixel in tutto e la scia non si
     * vedeva. Campionati nello spazio coprono una novantina di pixel.
     */
    const CODA = 14;
    const PASSO_SCIA = 7;
    const DIREZIONI = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ];

    const nuova = (dentro) => {
      const x0 = Math.round((Math.random() * W) / PASSO) * PASSO + 0.5;
      const y0 = Math.round((Math.random() * (dentro ? H : PASSO * 2)) / PASSO) * PASSO + 0.5;
      return {
        x: x0,
        y: y0,
        dir: (Math.random() * 4) | 0,
        vel: 22 + Math.random() * 34,
        // Distanza dall'ultimo incrocio: arrivata a PASSO si decide se girare.
        percorso: 0,
        tinta: TINTE[(Math.random() * TINTE.length) | 0],
        alpha: 0.16 + Math.random() * 0.2,
        scia: [{ x: x0, y: y0 }],
        // Vita in secondi: senza, un agente che gira in tondo resterebbe per
        // sempre nello stesso angolo e la distribuzione si sbilancerebbe.
        vita: 14 + Math.random() * 22,
      };
    };

    const attenua = (t) => {
      // Distanza dal centro dello schermo, dove sta il testo: 0 al centro,
      // 1 ai bordi. Sostituisce la maschera CSS, che costava più del disegno.
      const dx = Math.abs(t.x - W / 2) / (W / 2);
      const dy = Math.abs(t.y - H / 2) / (H / 2);
      return Math.min(1, 0.12 + Math.max(dx, dy) * 1.5);
    };

    const dimensiona = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      // Il rapporto pixel è limitato a 2: oltre non si distingue una linea da
      // 1px e il costo di riempimento cresce col quadrato.
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      tele.width = Math.round(W * dpr);
      tele.height = Math.round(H * dpr);
      // La dimensione CSS va imposta qui e non nel foglio di stile: <canvas> è
      // un elemento sostituito, quindi né inset:0 né width:100% lo portano
      // affatto alla misura del viewport — con dpr 2 il riquadro veniva più
      // grande dello schermo e le tracce uscivano fuori scala. Dandola in pixel
      // dalla stessa variabile con cui disegno, i due non possono divergere.
      tele.style.width = W + 'px';
      tele.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const quante = Math.max(3, Math.min(14, Math.round((W * H) / 110000)));
      tracce = Array.from({ length: quante }, () => nuova(true));
    };

    const disegna = (ora) => {
      // Un fotogramma su due: una traccia avanza di mezzo pixel per fotogramma,
      // e fra 30 e 60 fps la differenza non si vede, il costo sì.
      if (ultimo && ora - ultimo < 30) {
        raf = requestAnimationFrame(disegna);
        return;
      }
      const dt = ultimo ? Math.min(0.05, (ora - ultimo) / 1000) : 0;
      ultimo = ora;
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1;

      for (let i = 0; i < tracce.length; i++) {
        const t = tracce[i];
        t.vita -= dt;
        const [dx, dy] = DIREZIONI[t.dir];
        const passo = t.vel * dt;
        t.x += dx * passo;
        t.y += dy * passo;
        t.percorso += passo;

        if (t.percorso >= PASSO) {
          t.percorso = 0;
          // Riallineo all'incrocio prima di girare: senza, la svolta cadrebbe
          // fuori dalla griglia e si vedrebbe che le due cose non c'entrano.
          t.x = Math.round((t.x - 0.5) / PASSO) * PASSO + 0.5;
          t.y = Math.round((t.y - 0.5) / PASSO) * PASSO + 0.5;
          if (Math.random() < 0.42) t.dir = (t.dir + (Math.random() < 0.5 ? 1 : 3)) % 4;
        }

        // Un punto ogni PASSO_SCIA pixel percorsi, non uno per fotogramma.
        const u = t.scia[t.scia.length - 1];
        if (Math.abs(t.x - u.x) + Math.abs(t.y - u.y) >= PASSO_SCIA) {
          t.scia.push({ x: t.x, y: t.y });
          if (t.scia.length > CODA) t.scia.shift();
        }

        const fuori = t.x < -PASSO || t.x > W + PASSO || t.y < -PASSO || t.y > H + PASSO;
        if (fuori || t.vita <= 0) {
          tracce[i] = nuova(false);
          continue;
        }

        const a = t.alpha * attenua(t);
        // Un solo tracciato per agente con un gradiente dalla coda alla testa.
        // Disegnare i segmenti uno per uno con il proprio colore costava, e
        // misurato faceva scendere gli fps da 36 a 25: quattordici agenti per
        // quattordici segmenti sono duecento tracciati invece di quattordici.
        // Sulle svolte il gradiente segue la corda e non il percorso, che a
        // questa trasparenza non si distingue.
        const coda = t.scia[0];
        const g = ctx.createLinearGradient(coda.x, coda.y, t.x, t.y);
        g.addColorStop(0, `rgba(${t.tinta},0)`);
        g.addColorStop(1, `rgba(${t.tinta},${a})`);
        ctx.strokeStyle = g;
        ctx.beginPath();
        ctx.moveTo(coda.x, coda.y);
        for (let k = 1; k < t.scia.length; k++) ctx.lineTo(t.scia[k].x, t.scia[k].y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
        // Punto di testa: dà la direzione, che la sola scia non renderebbe.
        ctx.fillStyle = `rgba(${t.tinta},${Math.min(0.7, a * 2.4)})`;
        ctx.fillRect(t.x - 1, t.y - 1, 2, 2);
      }
      raf = requestAnimationFrame(disegna);
    };
    const avvia = () => {
      if (raf === null) {
        ultimo = 0;
        raf = requestAnimationFrame(disegna);
      }
    };
    const ferma = () => {
      if (raf !== null) {
        cancelAnimationFrame(raf);
        raf = null;
      }
    };

    dimensiona();
    // Parte a caricamento finito e in un momento di quiete: prima disegnava già
    // durante il primo rendering e gli contendeva il thread.
    const parti = () =>
      'requestIdleCallback' in window
        ? requestIdleCallback(avvia, { timeout: 2000 })
        : setTimeout(avvia, 1000);
    if (document.readyState === 'complete') parti();
    else window.addEventListener('load', parti, { once: true });

    let attesa = null;
    window.addEventListener('resize', () => {
      clearTimeout(attesa);
      attesa = setTimeout(dimensiona, 180);
    });
    document.addEventListener('visibilitychange', () => (document.hidden ? ferma() : avvia()));
  }

  /* preventivo configurator */
  const cfgTypes = document.getElementById('cfgTypes');
  if (cfgTypes) {
    const addons = document.querySelectorAll('#cfgAddons input');
    // Elementi dell'hero: la prima domanda del configuratore sta lassù, e da
    // qui si tiene in sincrono. Se l'hero non ci fosse — pagina di manutenzione,
    // markup cambiato — restano null e non succede niente.
    const eroeTipi = document.getElementById('heroTipi');
    const eroeTime = document.getElementById('heroTime');

    const elMin = document.getElementById('cfgMin');
    const elMax = document.getElementById('cfgMax');
    const elTime = document.getElementById('cfgTime');
    const elCta = document.getElementById('cfgCta');
    const elDelta = document.getElementById('cfgDelta');
    const elSticky = document.getElementById('cfgSticky');
    const elStickyVal = document.getElementById('cfgStickyVal');
    const elBar = document.getElementById('cfgBar');
    const elEco = document.getElementById('cfgEcho');
    const elEcoVis = document.getElementById('cfgEchoVis');
    const elEcoSr = document.getElementById('cfgEchoSr');
    const elLink = document.getElementById('cfgLink');
    const elLinkEsito = document.getElementById('cfgLinkEsito');
    // Con i prezzi spenti (vedi la 016) questi due esistono e cfgMin/cfgMax no:
    // il riquadro mostra cosa si sta chiedendo invece di quanto costa.
    const elRiepilogo = document.getElementById('cfgRiepilogo');
    const elTipoCampo = document.getElementById('cfgTipoCampo');
    // Stesso raggruppamento di src/lib/content.ts, e per lo stesso motivo: non
    // dipendere dai dati locale di ICU, che sul server possono mancare e far
    // uscire "4500" dove qui usciva "4.500".
    const fmt = (n) => '€' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    /**
     * Porta un numero da un valore all'altro invece di sostituirlo di scatto.
     *
     * Serve a confermare che la scelta è stata registrata: prima il totale
     * cambiava senza alcun segnale, e su un riquadro con dieci opzioni non era
     * evidente quale avesse prodotto quale cifra. Con movimento ridotto attivo
     * scrive subito il valore finale, senza animazione.
     */
    const conta = (el, da, a, durata = 260) => {
      if (menoMoto.matches || da === a) {
        el.textContent = fmt(a);
        return;
      }
      if (el._anim) cancelAnimationFrame(el._anim);
      const t0 = performance.now();
      const passo = (ora) => {
        const q = Math.min(1, (ora - t0) / durata);
        // Uscita morbida: parte rapido e si assesta, come il resto del sito.
        const e = 1 - Math.pow(1 - q, 3);
        el.textContent = fmt(Math.round((da + (a - da) * e) / 10) * 10);
        if (q < 1) el._anim = requestAnimationFrame(passo);
        else el.textContent = fmt(a);
      };
      el._anim = requestAnimationFrame(passo);
    };

    /** Valori attualmente mostrati, per sapere da dove far partire il conteggio. */
    let mostrati = null;
    let timerDelta = null;

    /* ---- Le tre cose che valgono con o senza prezzo --------------------------
       Erano in coda a compute(). Con i prezzi spenti compute() esce prima —
       niente cifre da animare — ma queste tre devono succedere comunque, e
       riscriverle nel ramo senza prezzo avrebbe voluto dire due copie del
       raccordo con l'hero: quella che si aggiorna e quella che si dimentica. */

    /** Il pallino dell'hero segue la scelta fatta qui in fondo.
        Il confronto è sull'attributo e non sul testo: con il sito in inglese le
        etichette sono tradotte, il confronto non trovava niente, e il pallino
        restava fermo sulla prima voce qualunque cosa si scegliesse. */
    const allineaHero = (active) => {
      if (!eroeTipi) return;
      const k = chiave(active);
      eroeTipi
        .querySelectorAll('.hero-tipo')
        .forEach((b) => b.classList.toggle('active', chiave(b) === k));
    };

    /** Il tempo, nel riquadro e nell'hero. Non è un prezzo: si mostra sempre. */
    const aggiornaTempo = (weeks) => {
      const en = document.documentElement.lang === 'en';
      const wTxt = en
        ? weeks <= 1 ? 'about 1 week' : weeks <= 6 ? `about ${weeks} weeks` : `${weeks}+ weeks`
        : weeks <= 1 ? 'circa 1 settimana' : weeks <= 6 ? `circa ${weeks} settimane` : `${weeks}+ settimane`;
      if (elTime) elTime.textContent = wTxt;
      if (eroeTime) eroeTime.textContent = wTxt;
    };

    /** Il messaggio precompilato. Con `stima` vuota non nomina nessuna cifra:
        è il caso normale finché i prezzi sono spenti. Le scelte arrivano comunque
        come campi del modulo — questo testo è la cortesia di trovare il campo già
        scritto, non il modo in cui la richiesta viaggia. */
    const messaggio = (label, extras, stima) => {
      const en = document.documentElement.lang === 'en';
      const pezzi = `${label.trim()}${extras.length ? ' + ' + extras.join(', ') : ''}`;
      if (stima === '') {
        return en
          ? `Hi, I'd like a quote for: ${pezzi}.`
          : `Ciao, vorrei un preventivo per: ${pezzi}.`;
      }
      return en
        ? `Hi, I'd like a quote for: ${pezzi} (estimate ${stima}).`
        : `Ciao, vorrei un preventivo per: ${pezzi} (stima ${stima}).`;
    };

    /* ---- Il preventivo come indirizzo ----------------------------------------
       Le scelte finiscono nel frammento: #p=ecommerce+seoavanzata+multilingua.
       Il primo pezzo è il tipo di progetto, gli altri sono le funzioni aggiunte.

       La chiave è ricavata dall'etichetta e non da un indice, perché gli indici
       cambiano: basta che qualcuno riordini il listino nel pannello e ogni link
       già mandato punterebbe a un preventivo diverso senza dirlo. Ricavarla dal
       testo la rende stabile finché l'etichetta è la stessa, e se un'etichetta
       viene riscritta il pezzo semplicemente non corrisponde più — si ignora,
       invece di applicare la voce sbagliata.
       Gli accenti sono normalizzati e la punteggiatura sparisce, così
       «Area riservata / login» diventa «areariservatalogin»: leggibile in una
       chat, e senza caratteri che un client di posta possa troncare. */
    /* La chiave NON si ricalcola qui: la scrive il server nell'attributo data-k
       (vedi chiaveListino in src/lib/content.ts). Ricavarla dal testo mostrato
       era il difetto: con il sito in inglese le etichette sono tradotte, quindi
       un link fatto in italiano non si riapriva in inglese e le funzioni
       aggiunte cadevano in silenzio. Leggere l'attributo elimina il problema e
       una duplicazione di logica insieme. */
    const chiave = (el) => el.dataset.k || '';
    const chiaveAddon = (input) => input.dataset.k || '';

    /** Vero appena il visitatore tocca qualcosa: prima di allora l'indirizzo
        resta quello che ha digitato, che non va riscritto sotto il cursore. */
    let toccato = false;

    const indirizzoPreventivo = () => {
      const attivo = cfgTypes.querySelector('.cfg-type.active');
      const pezzi = [chiave(attivo)];
      addons.forEach((a) => {
        if (a.checked) pezzi.push(chiaveAddon(a));
      });
      const u = new URL(window.location.href);
      u.hash = 'p=' + pezzi.join('+');
      return u.href;
    };

    /* replaceState e non location.hash: quest'ultimo aggiunge una voce alla
       cronologia a ogni spunta, e dopo dieci scelte il tasto «indietro» avrebbe
       dieci passi da rifare prima di uscire dalla pagina. Fa anche saltare la
       vista all'ancora, che qui non esiste. */
    const scriviIndirizzo = () => {
      if (!toccato) return;
      try {
        history.replaceState(null, '', indirizzoPreventivo());
      } catch (e) {
        /* Alcuni browser rifiutano replaceState su file:// o in contesti
           particolari. Non è un motivo per far fallire il configuratore: il
           pulsante di copia costruisce l'indirizzo da sé e continua a funzionare. */
      }
    };

    const compute = () => {
      const active = cfgTypes.querySelector('.cfg-type.active');
      let price = +active.dataset.price;
      let weeks = +active.dataset.weeks;
      let label = active.textContent;
      const extras = [];
      addons.forEach((a) => {
        if (a.checked) {
          price += +a.dataset.price;
          weeks += +a.dataset.weeks;
          extras.push(a.parentElement.querySelector('span').textContent);
        }
      });

      /* Lo specchio del tipo scelto dentro il modulo dei contatti. Le funzioni e
         le domande sul contesto sono campi veri e viaggiano da sé; il tipo è fatto
         di <button>, quindi qualcuno deve scriverlo, e quel qualcuno è qui —
         l'unico punto che sa sempre quale pulsante è attivo. Vedi il commento nel
         modulo in Contatti.astro. */
      if (elTipoCampo) elTipoCampo.value = chiave(active) || '';

      /* Il riepilogo di cosa si sta chiedendo. Esiste solo con i prezzi spenti:
         con la cifra al centro del riquadro la conferma della scelta era la cifra
         stessa, senza va detta in parole. Si riscrive per intero a ogni cambio —
         sono cinque voci, e un aggiornamento differenziale qui sarebbe complessità
         senza guadagno. */
      if (elRiepilogo) {
        elRiepilogo.textContent = '';
        const voci = [label.trim(), ...extras];
        for (const v of voci) {
          const li = document.createElement('li');
          li.textContent = v;
          elRiepilogo.appendChild(li);
        }
      }

      /* Con i prezzi spenti il server non manda nessun data-price: NaN sarebbe il
         risultato di ogni somma, e le cifre non hanno dove andare perché il
         riquadro del prezzo non è nemmeno nel markup. Si esce qui, dopo aver fatto
         tutto quello che non riguarda il prezzo. */
      if (!elMin || !elMax) {
        aggiornaTempo(weeks);
        if (elStickyVal) elStickyVal.textContent = label.trim();
        allineaHero(active);
        elCta.dataset.msg = messaggio(label, extras, '');
        scriviIndirizzo();
        return;
      }

      const min = Math.round((price * 0.9) / 10) * 10;
      const max = Math.round((price * 1.3) / 10) * 10;

      if (mostrati === null) {
        // Primo calcolo: i valori sono già nell'HTML resi dal server, niente da animare.
        elMin.textContent = fmt(min);
        elMax.textContent = fmt(max);
      } else {
        conta(elMin, mostrati.min, min);
        conta(elMax, mostrati.max, max);

        if (elBar && !menoMoto.matches) {
          // Rimuovere la classe e leggere offsetWidth forza il riavvio
          // dell'animazione: senza, un secondo cambio ravvicinato non la
          // farebbe ripartire perché la classe è già presente.
          elBar.classList.remove('run');
          void elBar.offsetWidth;
          elBar.classList.add('run');
        }

        // Quanto è costata l'ultima scelta. Il totale da solo non lo dice.
        const dPrezzo = min - mostrati.min;
        const dSett = weeks - mostrati.weeks;
        if (elDelta && (dPrezzo || dSett)) {
          const segno = (n) => (n > 0 ? '+' : '−') + Math.abs(n).toLocaleString('it-IT');
          const en2 = document.documentElement.lang === 'en';
          const pezzi = [];
          if (dPrezzo) pezzi.push(segno(dPrezzo) + ' €');
          if (dSett) pezzi.push(segno(dSett) + (en2 ? ' wk' : ' sett.'));
          elDelta.textContent = pezzi.join(' · ');
          elDelta.classList.toggle('giu', dPrezzo < 0);
          elDelta.classList.add('on');
          clearTimeout(timerDelta);
          timerDelta = setTimeout(() => elDelta.classList.remove('on'), 2600);
        }
      }
      mostrati = { min, max, weeks };
      if (elStickyVal) elStickyVal.textContent = `${fmt(min)} – ${fmt(max)}`;
      allineaHero(active);
      aggiornaTempo(weeks);
      // I valori nel messaggio vengono dal calcolo, non da textContent: durante
      // il conteggio quello contiene cifre intermedie, e un clic sul pulsante a
      // metà animazione avrebbe precompilato il form con una stima inesistente.
      elCta.dataset.msg = messaggio(label, extras, `${fmt(min)}–${fmt(max)}`);
      scriviIndirizzo();
    };

    cfgTypes.addEventListener('click', (e) => {
      const btn = e.target.closest('.cfg-type');
      if (!btn) return;
      cfgTypes.querySelectorAll('.cfg-type').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      toccato = true;
      compute();
    });
    addons.forEach((a) =>
      a.addEventListener('change', () => {
        toccato = true;
        compute();
      })
    );
    document.addEventListener('langchange', compute);

    const oggettoPreventivo = () =>
      document.documentElement.lang === 'en'
        ? 'Quote request (configurator)'
        : 'Richiesta preventivo (configuratore)';

    // prefill contact message on CTA click
    elCta.addEventListener('click', () => {
      const msgField = document.getElementById('message');
      const subj = document.getElementById('subject');
      if (msgField && elCta.dataset.msg) {
        msgField.value = elCta.dataset.msg;
        msgField.dataset.cfgPrefill = '1';
        if (subj) {
          subj.value = oggettoPreventivo();
          subj.dataset.cfgPrefill = '1';
        }
        msgField.dispatchEvent(new Event('input', { bubbles: true }));
      }
      // Il pulsante riempiva il form e portava ai contatti senza dire niente:
      // chi non se ne accorgeva lo cliccava due volte. Ora conferma, e lo fa
      // accanto al form invece che accanto al pulsante, perché è là che si
      // arriva.
      if (!elEco || !elEcoVis) return;
      const en = document.documentElement.lang === 'en';
      /* Con i prezzi spenti non c'è nessuna cifra da confermare — e `mostrati`
         resta null, perché compute() esce prima di calcolarla: leggerlo qui era
         un errore in attesa del primo clic. Si conferma quello che è appena
         successo davvero, cioè che la richiesta è finita nel modulo. */
      const testo = mostrati
        ? en
          ? `> quote of ${fmt(mostrati.min)}–${fmt(mostrati.max)} copied into the form below`
          : `> preventivo di ${fmt(mostrati.min)}–${fmt(mostrati.max)} copiato nel form qui sotto`
        : en
          ? '> your request has been copied into the form below'
          : '> la tua richiesta è finita nel form qui sotto';
      elEco.hidden = false;
      if (elEcoSr) elEcoSr.textContent = testo; // annunciato una volta, intero
      if (menoMoto.matches) {
        elEcoVis.textContent = testo;
        return;
      }
      clearInterval(elEcoVis._t);
      elEcoVis.textContent = '';
      const cursore = document.createElement('span');
      cursore.className = 'cursore';
      elEcoVis.appendChild(cursore);
      let i = 0;
      elEcoVis._t = setInterval(() => {
        i += 1;
        cursore.remove();
        elEcoVis.textContent = testo.slice(0, i);
        elEcoVis.appendChild(cursore);
        if (i >= testo.length) clearInterval(elEcoVis._t);
      }, 20);
    });

    /* I bottoni dell'hero non calcolano niente: premono il bottone corrispondente
       del configuratore e lasciano fare a compute(). Così scegliere in cima è
       identico a scegliere in fondo, e quando il visitatore arriva al
       configuratore la sua scelta è già selezionata. L'accoppiamento è
       sull'etichetta perché è ciò che entrambe le liste mostrano, e viene dallo
       stesso listino nel database. */
    if (eroeTipi) {
      const tipiCfg = [...cfgTypes.querySelectorAll('.cfg-type')];
      eroeTipi.querySelectorAll('.hero-tipo').forEach((b) => {
        b.addEventListener('click', () => {
          eroeTipi.querySelectorAll('.hero-tipo').forEach((x) => x.classList.remove('active'));
          b.classList.add('active');
          // Sull'attributo, non sul testo: il confronto fra il testo del pulsante
          // e l'etichetta italiana non trovava niente con il sito in inglese, e
          // scegliere il tipo di progetto nell'hero non faceva nulla. Provato:
          // in italiano funzionava, in inglese il configuratore non si muoveva.
          const gemello = tipiCfg.find((t) => chiave(t) === chiave(b));
          if (gemello) gemello.click();
        });
      });
    }

    /* ---- Riapre un preventivo arrivato per link ------------------------------
       Si applica una volta, prima del primo compute(), così i valori resi dal
       server vengono sostituiti in silenzio invece di essere animati da una
       cifra che il visitatore non ha mai visto.
       Quello che non corrisponde viene ignorato senza dire niente: un'etichetta
       riscritta nel pannello rende vecchi i link già mandati, e in quel caso
       aprire il configuratore sui valori di partenza è il comportamento giusto —
       molto meglio di un errore per qualcosa che il visitatore non ha sbagliato. */
    const applicaDaIndirizzo = () => {
      const m = /(?:^|[#&])p=([^&]+)/.exec(window.location.hash);
      if (!m) return false;
      const pezzi = decodeURIComponent(m[1]).split('+').filter(Boolean);
      if (!pezzi.length) return false;

      let applicato = false;
      const tipo = [...cfgTypes.querySelectorAll('.cfg-type')].find((t) => chiave(t) === pezzi[0]);
      if (tipo) {
        cfgTypes.querySelectorAll('.cfg-type').forEach((b) => b.classList.remove('active'));
        tipo.classList.add('active');
        applicato = true;
      }
      // Le funzioni si azzerano solo se il link ne nomina almeno una valida:
      // così un link con il solo tipo di progetto non spegne una spunta che il
      // visitatore avesse già messo prima di ricaricare.
      const chiesti = new Set(pezzi.slice(1));
      if (chiesti.size) {
        addons.forEach((a) => {
          if (chiesti.has(chiaveAddon(a))) {
            a.checked = true;
            applicato = true;
          } else {
            a.checked = false;
          }
        });
      }
      // Anche i pulsanti dell'hero devono mostrare la scelta arrivata dal link:
      // compute() li allinea da sé sull'etichetta, quindi qui non serve altro.
      return applicato;
    };

    const daLink = applicaDaIndirizzo();
    if (daLink) toccato = true;

    compute();

    if (daLink) {
      /* Chi arriva da un link è già oltre la fase «cosa vendi»: sta guardando
         una cifra sua. Portarlo al configuratore invece di lasciarlo in cima è
         il motivo per cui il link esiste. */
      const sezione = document.getElementById('preventivo');
      if (sezione) {
        // Un fotogramma di attesa: al momento in cui questo file gira il
        // layout non è ancora definitivo (i caratteri stanno arrivando) e la
        // posizione calcolata adesso sarebbe quella sbagliata di poco.
        requestAnimationFrame(() =>
          sezione.scrollIntoView({ behavior: menoMoto.matches ? 'auto' : 'smooth', block: 'start' })
        );
      }
      /* E il messaggio del form parte già pieno, senza dover passare dal
         pulsante: chi ha ricevuto il link ha già visto la configurazione, e
         chiedergli di ricliccarla per poterla mandare è un passaggio a vuoto.
         Solo se il campo è vuoto — non si sovrascrive quello che ha scritto lui. */
      const campo = document.getElementById('message');
      const ogg = document.getElementById('subject');
      if (campo && !campo.value && elCta.dataset.msg) {
        campo.value = elCta.dataset.msg;
        campo.dataset.cfgPrefill = '1';
        if (ogg && !ogg.value) {
          ogg.value = oggettoPreventivo();
          ogg.dataset.cfgPrefill = '1';
        }
      }
    }

    /* Se la lingua cambia dopo avere copiato la richiesta nel modulo, anche i
       due campi generati dal configuratore seguono la scelta. I testi scritti
       a mano dal visitatore non vengono mai toccati. */
    document.addEventListener('langchange', () => {
      const campo = document.getElementById('message');
      const ogg = document.getElementById('subject');
      if (campo?.dataset.cfgPrefill === '1' && elCta.dataset.msg) {
        campo.value = elCta.dataset.msg;
        campo.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (ogg?.dataset.cfgPrefill === '1') ogg.value = oggettoPreventivo();
    });

    /* ---- Copia il link ------------------------------------------------------- */
    if (elLink) {
      // Il pulsante esiste solo se il JS gira: nel markup nasce hidden.
      elLink.hidden = false;

      const esito = (testo) => {
        if (!elLinkEsito) return;
        elLinkEsito.textContent = testo;
        clearTimeout(elLinkEsito._t);
        elLinkEsito._t = setTimeout(() => {
          elLinkEsito.textContent = '';
        }, 4000);
      };

      /* Ripiego per quando la clipboard non è disponibile: su http la API non
         esiste affatto (serve un contesto sicuro), e su alcuni browser è negata
         senza permesso. In quel caso si seleziona il testo in un campo
         temporaneo — se anche la copia vecchio stile viene rifiutata, il campo
         resta selezionato e basta un Ctrl+C. Nessun ramo finisce senza dire
         niente al visitatore. */
      const copiaVecchioStile = (testo) => {
        const campo = document.createElement('input');
        campo.value = testo;
        campo.setAttribute('readonly', '');
        campo.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
        document.body.appendChild(campo);
        campo.select();
        campo.setSelectionRange(0, testo.length);
        let riuscito = false;
        try {
          riuscito = document.execCommand('copy');
        } catch (e) {
          riuscito = false;
        }
        campo.remove();
        return riuscito;
      };

      elLink.addEventListener('click', async () => {
        const url = indirizzoPreventivo();
        const en = document.documentElement.lang === 'en';
        // L'indirizzo viene scritto comunque nella barra: se la copia non
        // riesce, quello che si vede è già il link giusto da prendere a mano.
        toccato = true;
        scriviIndirizzo();
        try {
          if (!navigator.clipboard) throw new Error('senza clipboard');
          /* Con una scadenza, perché writeText può restare appesa per sempre:
             dove il permesso per gli appunti va concesso a mano, la promessa non
             si risolve né si rifiuta finché qualcuno non risponde, e il
             visitatore non riceve nessun riscontro — ha premuto un pulsante che
             non dice niente. Trovato provando: nessun messaggio, e nessun errore.
             Dopo un secondo e due decimi si passa al ripiego. */
          await Promise.race([
            navigator.clipboard.writeText(url),
            new Promise((_, rifiuta) =>
              setTimeout(() => rifiuta(new Error('appunti senza risposta')), 1200)
            ),
          ]);
          esito(en ? 'Link copied.' : 'Link copiato.');
        } catch (e) {
          if (copiaVecchioStile(url)) {
            esito(en ? 'Link copied.' : 'Link copiato.');
          } else {
            esito(
              en
                ? 'Copy it from the address bar: it is already the right link.'
                : "Copialo dalla barra dell'indirizzo: è già il link giusto."
            );
          }
        }
      });
    }

    // La barra della stima su telefono segue la visibilità del configuratore.
    // Il CSS la mostra solo sotto 780px, quindi qui non serve controllare la
    // larghezza: su desktop resta display:none e l'osservatore è innocuo.
    if (elSticky && 'IntersectionObserver' in window) {
      const sezione = document.getElementById('preventivo');
      if (sezione) {
        new IntersectionObserver(
          (voci) => voci.forEach((v) => elSticky.classList.toggle('on', v.isIntersecting)),
          { threshold: 0.12 }
        ).observe(sezione);
      }
    }
  }

  /* widget risposte rapide */
  const chatWidget = document.getElementById('chatWidget');
  if (chatWidget) {
    const launch = document.getElementById('chatLaunch');
    const panel = document.getElementById('chatPanel');
    const closeBtn = document.getElementById('chatClose');
    const msgs = document.getElementById('chatMsgs');
    const form = document.getElementById('chatForm');
    const input = document.getElementById('chatText');
    const history = [];

    const toggle = (open) => {
      const isOpen = open ?? panel.hidden;
      panel.hidden = !isOpen;
      chatWidget.classList.toggle('open', isOpen);
      if (isOpen) setTimeout(() => input.focus(), 50);
    };
    launch.addEventListener('click', () => toggle());
    closeBtn.addEventListener('click', () => toggle(false));

    const addMsg = (text, who) => {
      const d = document.createElement('div');
      d.className = 'cmsg ' + who;
      d.textContent = text;
      msgs.appendChild(d);
      msgs.scrollTop = msgs.scrollHeight;
      return d;
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      addMsg(text, 'user');
      history.push({ role: 'user', content: text });
      input.value = '';
      input.disabled = true;

      const typing = document.createElement('div');
      typing.className = 'cmsg typing';
      typing.innerHTML = '<i></i><i></i><i></i>';
      msgs.appendChild(typing);
      msgs.scrollTop = msgs.scrollHeight;

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: history.slice(-12) }),
        });
        const data = await res.json().catch(() => ({}));
        typing.remove();
        const reply = data.reply || 'Scrivimi a info@dextlab.it e ti ricontatto!';
        addMsg(reply, 'bot');
        history.push({ role: 'assistant', content: reply });
      } catch (err) {
        typing.remove();
        addMsg('Connessione assente. Scrivimi a info@dextlab.it!', 'bot');
      } finally {
        input.disabled = false;
        input.focus();
      }
    });
  }

  /* footer year */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* contact form — invio asincrono verso l'endpoint in form.action */
  const form = document.getElementById('contactForm');
  const status = document.getElementById('formStatus');
  const btn = document.getElementById('submitBtn');


  if (!form || !status || !btn) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    status.className = 'form-status';

    if (!form.checkValidity()) {
      status.textContent = 'Compila i campi obbligatori.';
      status.classList.add('err');
      return;
    }

    /* L'arco gira per tutto e solo il tempo in cui la richiesta è in volo.
       Nessuna durata scritta da me: un'animazione di otto decimi su una risposta
       che arriva in centoventi millesimi è una finta che rallenta, e su una che
       ne prende tre secondi è una finta che mente al contrario. Qui il movimento
       è indeterminato — non finge di sapere quanto manca — e si ferma quando c'è
       la risposta. */
    btn.disabled = true;
    btn.classList.add('in-volo');
    btn.classList.remove('fatto');
    /* Nessuna scrittura di testo: l'etichetta d'attesa è già nel markup e la
       mostra il CSS. Scriverla da qui staccava il nodo che il dizionario aveva
       raccolto, e dopo il primo invio il pulsante restava nella lingua di quel
       momento per sempre. Vedi il commento in Contatti.astro. */

    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(form),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.ok) {
        status.textContent = data.message || 'Messaggio inviato! Ti rispondo entro 24 ore.';
        status.classList.add('ok');
        form.reset();
        // La spunta è una conferma, non un progresso: appare a cose fatte e se
        // ne va. Il testo di stato resta, perché è quello che si legge.
        btn.classList.add('fatto');
        clearTimeout(btn._spunta);
        btn._spunta = setTimeout(() => btn.classList.remove('fatto'), 2200);
      } else {
        status.textContent = (data && data.message) || 'Errore durante l’invio. Riprova o scrivimi via email.';
        status.classList.add('err');
      }
    } catch (err) {
      status.textContent = 'Connessione assente. Riprova o scrivimi via email.';
      status.classList.add('err');
    } finally {
      btn.disabled = false;
      btn.classList.remove('in-volo');
    }
  });
})();
