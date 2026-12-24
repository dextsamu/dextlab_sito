/* Dext Lab — i18n IT→EN (text-node based, no markup changes) */
(function () {
  'use strict';

  // dizionario: testo italiano -> inglese
  const EN = {
    // nav
    'Servizi': 'Services', 'Perché me': 'Why me',
    // nomi dell'indice sul bordo destro
    'Inizio': 'Start', 'Tecnologie': 'Technologies',
    'Approccio': 'Approach', 'Preventivo': 'Estimate', 'Domande': 'Questions', 'Contatti': 'Contact',
    'Recensioni': 'Reviews', 'Contattami': 'Contact me',
    // hero
    'Disponibile per nuovi progetti': 'Available for new projects',
    'Trasformo idee in': 'I turn ideas into', 'che funzionano.': 'that work.',
    'Siti web, web app ed': 'Websites, web apps and', 'e-commerce': 'e-commerce',
    'su misura. Senza template, senza agenzie.': 'made to measure. No templates, no agencies.',
    // «Scrivi il nome» (HeroNome.astro). I testi dentro i siti d'esempio stanno in
    // SitoEsempio.astro, quelli del modulo in src/lib/nome.ts.
    'Come si chiama la tua attività?': 'What is your business called?',
    'Ristorante': 'Restaurant', 'Negozio': 'Shop', 'Studio': 'Practice',
    'Artigiano': 'Tradesperson', 'Gestionale': 'Business software',
    'Voglio un sito così': 'I want a site like this',
    'Voglio un gestionale così': 'I want software like this',
    'È un assaggio: il tuo lo disegno su misura.': 'This is just a taste: yours is designed from scratch.',
    "Ferma l'esempio": 'Stop the demo', "Fai ripartire l'esempio": 'Restart the demo',
    'Iniziamo un progetto': "Let's start a project", 'Scopri i servizi': 'Explore services',
    'Chiedi un preventivo': 'Request a quote',
    'Guarda i lavori': 'View the work', 'Progetto in evidenza': 'Featured project',
    'online': 'online', 'per una risposta': 'for a reply',
    'Fisso': 'Fixed', 'il preventivo scritto': 'the written quote',
    'per il primo rilascio': 'to the first release',
    'Siti web': 'Websites', 'Web app': 'Web apps', 'Consulenza IT': 'IT consulting',
    'Privacy & GDPR': 'Privacy & GDPR',
    // La prima domanda del configuratore sta nell'hero: le tre cifre non
    // verificabili che c'erano prima non ci sono più.
    'Che tipo di progetto ti serve?': 'What kind of project do you need?',
    // Etichetta statica, presente sia nell'hero sia nel configuratore. Il valore
    // accanto («circa 1 settimana») lo riscrive il JS, che ha già la sua forma
    // inglese: qui serve solo la parola.
    'Tempi:': 'Timeline:',
    'Pronto in': 'Ready in', 'Calcola il preventivo': 'Get your estimate',
    // servizi
    'Cosa faccio': 'What I do', 'Servizi': 'Services', 'end-to-end': 'end-to-end',
    'Dalla prima riga di codice al deploy in produzione. Un unico interlocutore per tutto lo stack.':
      'From the first line of code to production. One point of contact for the whole stack.',
    'Siti Web': 'Websites',
    'Siti vetrina e landing page veloci, responsive e ottimizzati SEO. Design moderno che converte i visitatori in clienti.':
      'Fast, responsive, SEO-optimised showcase sites and landing pages. Modern design that turns visitors into clients.',
    'Web App': 'Web Apps',
    'Applicazioni web complete: gestionali, dashboard, piattaforme SaaS. Autenticazione, database e logica di business sicura.':
      'Complete web applications: management tools, dashboards, SaaS platforms. Auth, database and secure business logic.',
    'Negozi online con pagamenti, catalogo e gestione degli ordini. Dalla vetrina al primo incasso, pronti per vendere davvero.':
      'Online stores with payments, catalogue and order management. From the storefront to the first sale, ready to actually sell.',
    'Pagamenti': 'Payments', 'Catalogo': 'Catalogue', 'Ordini': 'Orders',
    'Consulenza IT': 'IT Consulting',
    'Scelta dello stack, architettura, sicurezza e ottimizzazione. Ti affianco nelle decisioni tecniche che contano.':
      'Stack choice, architecture, security and optimisation. I support you on the technical decisions that matter.',
    // servizi: l'ingresso all'analisi (campo e pulsante sono fra le voci di /analisi)
    'Il tuo sito ha già qualche anno?': 'Is your website a few years old?',
    'Scopri in un minuto cosa non va: velocità, Google, sicurezza e privacy.':
      'Find out in a minute what is wrong: speed, Google, security and privacy.',
    // la stessa frase senza PAGESPEED_API_KEY
    'Scopri in un minuto cosa non va: uso da telefono, Google, sicurezza e privacy.':
      'Find out in a minute what is wrong: use on phones, Google, security and privacy.',
    // risultati: il valore per il cliente, non il codice di questo sito
    // lavori
    'Lavori': 'Work', 'Siti che sono': 'Sites that are', 'online adesso': 'online right now',
    'progetto mio': 'my own project',
    // La voce che porta alla pagina del lavoro. Il testo della pagina arriva dal
    // database, cioè è in italiano come le descrizioni delle schede: qui si
    // traduce quello che è scritto nel codice, che è l'unica cosa che il
    // dizionario può tradurre.
    // La voce che porta alla pagina del lavoro. La pagina in sé non passa da
    // qui: non carica questo file, e il suo testo arriva dal database, cioè è
    // in italiano come le descrizioni delle schede. Tradurre l'etichetta e
    // lasciare la pagina in italiano è meglio del contrario — chi legge in
    // inglese capisce cosa sta per aprire.
    'Guarda da vicino': 'Take a closer look',
    'Scrivimi due righe, al resto penso io.': 'Write me two lines, I will take it from there.',
    'Seleziona un progetto': 'Choose a project',
    'Apri il sito': 'Open the site',
    'Prove verificabili': 'Verifiable proof', 'Stato': 'Status',
    'Percorsi': 'Pages to explore', 'Schermate': 'Screenshots',
    'Ogni voce porta al sito vero: puoi aprirlo, esplorarlo e vedere da vicino cosa è stato realizzato.':
      'Every entry links to the real site: open it, explore it and see what was actually built.',
    'Qui entrano soltanto progetti reali, online e verificabili.':
      'Only real, live and verifiable projects belong here.',
    'Non sai quale ti serve? Il configuratore te lo chiarisce in due minuti.':
      'Not sure which one you need? The configurator sorts it out in two minutes.',
    "Si parte dall'ascolto: una call gratuita di mezz'ora, senza impegno.":
      'It starts with listening: a free half-hour call, no commitment.',
    'Prenota la call': 'Book the call',
    'Progetti reali,': 'Real projects,', 'non promesse': 'not promises',
    'rendering': 'rendering',
    'Astro 7 lato server a ogni richiesta, non una pagina statica rigenerata a mano.':
      'Astro 7 server-side on every request, not a static page rebuilt by hand.',
    'contenuti': 'content',
    'Prezzi, recensioni e FAQ stanno su PostgreSQL e si cambiano dal pannello, senza toccare il codice.':
      'Prices, reviews and FAQs live in PostgreSQL and are edited from the admin panel, without touching code.',
    'deploy': 'deploy',
    'Da un push alla produzione in due minuti: immagine costruita, pubblicata e messa in servizio da sola.':
      'From a push to production in two minutes: image built, published and rolled out on its own.',
    'controlli': 'checks',
    'Verifiche automatiche prima di ogni pubblicazione: se una fallisce, il deploy non parte.':
      'Automated checks before every release: if one fails, the deploy does not run.',
    'caratteri': 'fonts',
    'Serviti da questo dominio: la pagina non fa nessuna richiesta verso altri host.':
      'Served from this domain: the page makes no request to any other host.',
    'senza JS': 'without JS',
    'Con JavaScript disattivato la pagina resta leggibile per intero, sezioni comprese.':
      'With JavaScript off the page stays fully readable, sections included.',
    'Vuoi vedere come lavoro su un progetto tuo?': 'Want to see how I work on a project of yours?',
    'Scrivimi': 'Write to me',
    // pannello di stato nel footer
    'in linea': 'online', 'da': 'up for', 'pochi secondi': 'a few seconds',
    'rendering': 'rendering', 'lato server': 'server-side', 'risposta': 'response',
    'versione': 'version',
    // Le durate le compone il server in italiano ('3 ore', '2 giorni'): sono
    // dinamiche, quindi qui non possono stare come chiavi. Restano in italiano
    // anche in inglese, ed è una lacuna che segnalo invece di nascondere.
    // processo
    'Come lavoro': 'How I work', 'Un processo': 'A transparent', 'trasparente': 'process',
    'Niente sorprese. Ogni fase è condivisa, misurabile e orientata al risultato.':
      'No surprises. Every phase is shared, measurable and result-driven.',
    'Ascolto': 'Listen', 'Capisco obiettivi, target e vincoli. Definiamo insieme cosa significa "successo".':
      'I understand goals, audience and constraints. We define together what "success" means.',
    'Design': 'Design', 'Prototipo UI/UX accattivante e funzionale prima di scrivere codice.':
      'Captivating, functional UI/UX prototype before writing code.',
    'Sviluppo': 'Development', 'Codice pulito con le migliori tecnologie. Aggiornamenti costanti, zero black box.':
      'Clean code with the best technologies. Constant updates, zero black box.',
    'Deploy & Supporto': 'Deploy & Support', 'Vado live, monitoro e resto al tuo fianco anche dopo il lancio.':
      'I go live, monitor and stay by your side even after launch.',
    // stack — non più un nastro di dieci nomi: sopra quello che gira davvero,
    // letto dai file del progetto, sotto le competenze.
    'Tecnologie': 'Technologies', 'Quello che gira': 'What is running', 'qui sotto': 'under the hood',
    'Non un elenco di competenze: le tecnologie che stanno servendo questa pagina adesso. La lista è letta dai file del progetto mentre la pagina si costruisce, quindi non può invecchiare.':
      'Not a list of skills: the technologies serving this page right now. The list is read from the project files as the page is built, so it cannot go stale.',
    'rendering lato server': 'server-side rendering',
    'tipi controllati in CI': 'types checked in CI',
    'il processo che risponde': 'the process answering you',
    'contenuti e preventivi': 'content and estimates',
    'immagine nuova a ogni commit': 'a new image on every commit',
    // about
    "L'approccio": 'The approach',
    'Tecnologia al servizio della': 'Technology serving', 'tua idea': 'your idea',
    'Dietro Dext Lab': 'Behind Dext Lab', 'Ciao, sono Samuele.': "Hi, I'm Samuele.",
    'Seguo personalmente analisi, design, sviluppo e messa online. Per questo chi ti risponde è anche chi prende le decisioni tecniche e costruisce davvero il progetto.':
      'I personally handle analysis, design, development and launch. So the person replying to you is also the one making the technical decisions and actually building the project.',
    'Lavoro con attività locali, professionisti e piccole imprese che hanno un’idea da lanciare, un sito da rifare o un processo da trasformare in uno strumento più semplice.':
      'I work with local businesses, professionals and small companies that have an idea to launch, a website to rebuild or a process to turn into a simpler tool.',
    'Quando ha senso lavorare insieme': 'When working together makes sense',
    'Un’idea da lanciare': 'An idea to launch', 'Un sito da rifare': 'A website to rebuild',
    'Un lavoro da semplificare': 'A workflow to simplify',
    'nasce da un metodo diverso: unisco le migliori tecnologie moderne a un modo di lavorare snello, senza passaggi inutili, per costruire prodotti digitali su misura, più in fretta e a un costo accessibile.':
      'is born from a different method: I combine the best modern technologies with a lean way of working, with no pointless steps, to build tailor-made digital products, faster and at an accessible cost.',
    "Niente template riciclati né agenzie con dieci passaggi e tempi infiniti. Tu mi racconti l'obiettivo, io lo traduco in un prodotto curato nel design e pronto a funzionare.":
      'No recycled templates or agencies with ten steps and endless timelines. You tell me the goal, I turn it into a product crafted in design and ready to work.',
    // Gli impegni, che hanno preso il posto dei quattro punti di About e della
    // tabella «Perché Dext Lab». Le voci della tabella non sono più tradotte
    // perché non esistono più: dicevano cose su agenzie e freelance che nessuno
    // poteva verificare. 'Design su misura' sopravvive più sotto, come voce del
    // configuratore.
    'Quattro cose che ti prometto per iscritto': 'Four things I promise you in writing',
    'Prezzo fisso, prima di iniziare': 'Fixed price, before we start',
    'Il preventivo è chiaro e concordato prima della prima riga di codice. Se il lavoro cresce, si decide insieme.':
      'The quote is clear and agreed before the first line of code. If the work grows, we decide together.',
    'La data la dico prima, e la rispetto': 'I give you the date up front, and I keep it',
    'Non una stima da rivedere in corsa: una data, detta all\u2019inizio e mantenuta.':
      'Not an estimate to be revised along the way: a date, given at the start and kept.',
    'Risposta entro 24 ore': 'A reply within 24 hours',
    'A ogni messaggio, anche solo per dirti quando riesco a guardarlo davvero.':
      'To every message, even if only to tell you when I can properly look at it.',
    'Un solo interlocutore': 'One single contact',
    'Chi ti risponde è chi scrive il codice. Nessun passaggio di mano, nessun preventivo tradotto.':
      'The person answering you is the person writing the code. No handovers, no quote lost in translation.',
    // recensioni
    'Cosa dicono i': 'What', 'clienti': 'clients say',
    // I testi delle due recensioni d'esempio non sono più qui: la sezione esiste
    // solo se il database ha recensioni vere, e quelle vengono dal pannello —
    // non passano da questo dizionario. Le intestazioni restano, per quando ce
    // ne sarà una.
    // configuratore
    'Preventivo istantaneo': 'Instant quote', 'Configura il tuo': 'Configure your', 'progetto': 'project',
    'Stima indicativa in tempo reale. Nessun impegno: serve a darci un punto di partenza.':
      'Real-time indicative estimate. No commitment: just a starting point.',
    'Cosa ti serve?': 'What do you need?', 'Landing page': 'Landing page', 'Sito vetrina': 'Showcase site',
    'Web app su misura': 'Custom web app',
    'Aggiungi funzioni': 'Add features', 'Multilingua': 'Multilingual', 'SEO avanzata': 'Advanced SEO',
    'Blog / CMS': 'Blog / CMS', 'Area riservata / login': 'Members area / login',
    'Copywriting': 'Copywriting', 'Stima indicativa': 'Indicative estimate',
    'Copia il link di questo preventivo': 'Copy the link to this estimate',
    'Design su misura': 'Custom design', 'Responsive + performance': 'Responsive + performance',
    'Supporto post-lancio': 'Post-launch support', 'Richiedi questo preventivo': 'Request this quote',
    // Barra della stima su telefono.
    'Stima': 'Estimate', 'Richiedi': 'Request',
    'Stima orientativa, non vincolante. Il preventivo finale è gratuito.':
      'Indicative, non-binding estimate. The final quote is free.',
    /* Il configuratore con i prezzi spenti (vedi la 016). Le voci qui sotto
       esistono solo in quello stato, e quelle sopra solo nell'altro: il dizionario
       le tiene tutte, perché l'interruttore si può girare e un sito inglese con
       quattro domande in italiano è mezzo tradotto — che è peggio di non essere
       tradotto, perché sembra un errore invece di una scelta. */
    'Richiesta in due minuti': 'A request in two minutes',
    'Segna cosa ti serve: quello che scegli qui arriva con il tuo messaggio, e io ti rispondo con un preventivo scritto invece di chiederti le stesse cose per email.':
      'Tick what you need: what you choose here travels with your message, so I answer with a written quote instead of asking you the same things by email.',
    'Il contesto': 'Some context',
    'Facoltativo, ma è la parte che mi fa rispondere con un preventivo invece che con altre domande.':
      'Optional, but it is the part that lets me answer with a quote instead of more questions.',
    'Da dove parti?': 'Where are you starting from?',
    'Non ho ancora niente': 'I have nothing yet',
    'Ho un sito e va rifatto': 'I have a site and it needs rebuilding',
    'Ho un sito e va sistemato': 'I have a site and it needs fixing',
    'Quando ti serve?': 'When do you need it?',
    'Nessuna fretta': 'No rush',
    'Entro un mese': 'Within a month',
    'Ho una data fissata': 'I have a fixed date',
    'Testi e immagini?': 'Copy and images?',
    'Li ho pronti': 'I have them ready',
    'In parte': 'Partly',
    'Servono': 'They are needed',
    'Chi lo aggiorna dopo?': 'Who updates it afterwards?',
    'Voglio farlo da solo': 'I want to do it myself',
    'Preferisco che te ne occupi tu': 'I would rather you took care of it',
    'Non lo so ancora': 'I do not know yet',
    'La tua richiesta': 'Your request',
    'Ti rispondo entro 24 ore': 'I reply within 24 hours',
    'Preventivo scritto, fisso, gratuito': 'A written, fixed, free quote',
    'Nessun impegno finché non firmi': 'No commitment until you sign',
    'Manda questa richiesta': 'Send this request',
    'Copia il link di questa richiesta': 'Copy the link to this request',
    'Progetto': 'Project', 'Manda': 'Send',
    'Il prezzo dipende da cosa serve davvero: te lo mando per iscritto dopo una call gratuita di mezz’ora, ed è fisso.':
      'The price depends on what is actually needed: I send it in writing after a free half-hour call, and it is fixed.',
    // faq
    'Domande frequenti': 'FAQ', 'Le risposte': 'Answers', 'prima ancora': 'before you', 'di chiedere': 'even ask',
    'Quanto costa un sito o una web app?': 'How much does a site or web app cost?',
    "Dipende dall'obiettivo: una landing page parte da poche centinaia di euro, una web app su misura cresce in base alle funzioni. Ti do sempre un preventivo chiaro e fisso prima di iniziare, senza sorprese.":
      'It depends on the goal: a landing page starts from a few hundred euros, a custom web app grows with features. I always give a clear, fixed quote before starting, no surprises.',
    'Quanto tempo serve?': 'How long does it take?',
    // Le FAQ vere stanno nel database (pannello FAQ): qui il loro testo attuale.
    // Le voci col testo di riserva di content.ts restano per il sito senza FAQ.
    "Dipende dall'obiettivo: una landing page è un lavoro di pochi giorni, una web app su misura cresce in base alle funzioni. Ti do sempre un preventivo chiaro e fisso prima di iniziare, senza sorprese.":
      'It depends on the goal: a landing page takes a few days of work, a custom web app grows with its features. I always give a clear, fixed quote before starting, no surprises.',
    'Per un sito vetrina il primo rilascio arriva in circa una settimana; i progetti su misura richiedono qualche settimana in più. La data è scritta nel preventivo, prima di iniziare.':
      'For a showcase site the first release arrives in about a week; custom projects take a few more weeks. The date is written in the quote, before we start.',
    'Come si parte?': 'How do we start?',
    "Con una call gratuita di mezz'ora: mi racconti l'attività e cosa vuoi ottenere. Se hai già logo, foto o testi portali, altrimenti ne parliamo lì. Entro 24 ore ricevi un preventivo scritto e fisso, e non c'è nessun impegno finché non firmi.":
      'With a free half-hour call: you tell me about your business and what you want to achieve. If you already have a logo, photos or copy, bring them; if not, we talk it through. Within 24 hours you get a fixed written quote, with no commitment until you sign.',
    'Il sito è a norma GDPR?': 'Is the site GDPR compliant?',
    "Sì, è parte del lavoro: banner cookie solo se il sito usa cookie che lo richiedono, e allora funziona davvero; informativa scritta sul trattamento reale; registro dei trattamenti. Se ti serve, anche l'incarico di DPO esterno.":
      'Yes, it is part of the job: a cookie banner only if the site uses cookies that require one, and then it really works; a privacy notice written for the actual processing; a record of processing activities. If you need it, I can also act as external DPO.',
    'Dominio e hosting chi li gestisce?': 'Who manages domain and hosting?',
    'Dipende dal progetto. Chi li gestisce e quanto costano ogni anno lo trovi scritto nel preventivo, prima di iniziare: nessun costo che scopri dopo.':
      'It depends on the project. Who manages them and what they cost each year is written in the quote, before we start: no costs you find out later.',
    'Posso vedere dei lavori già fatti?': 'Can I see some past work?',
    'Sì. Nella sezione Lavori ci sono solo siti veri e online, ognuno con il link per aprirlo e controllare di persona.':
      'Yes. The Work section only shows real, live sites, each with a link to open it and check for yourself.',
    'Una landing è pronta in pochi giorni, un sito vetrina in un paio di settimane, i progetti su misura in qualche settimana in più. La data te la do prima di iniziare e la rispetto.':
      'A landing page is ready in a few days, a showcase site in a couple of weeks, custom projects in a few weeks more. I give you the date before starting and I stick to it.',
    'Posso modificare il sito dopo la consegna?': 'Can I edit the site after delivery?',
    'Certo. Ti consegno un prodotto pronto e, se vuoi, un modo semplice per aggiornarlo da solo. In alternativa resto io il tuo punto di riferimento per modifiche e nuove funzioni.':
      'Of course. I deliver a ready product and, if you want, an easy way to update it yourself. Otherwise I remain your reference for changes and new features.',
    'Offri assistenza dopo il lancio?': 'Do you offer support after launch?',
    'Sì. Monitoro che tutto funzioni e resto disponibile per supporto, aggiornamenti e miglioramenti nel tempo.':
      'Yes. I monitor that everything works and stay available for support, updates and improvements over time.',
    // contatti
    'Parliamone': "Let's talk", 'Hai un progetto': 'Got a project', 'in mente?': 'in mind?',
    'Raccontami la tua idea. Ti rispondo entro 24 ore con un primo riscontro, senza impegno.':
      "Tell me your idea. I'll reply within 24 hours with first feedback, no commitment.",
    'Prenota una call gratuita': 'Book a free call', 'Nome': 'Name', 'Email': 'Email', 'Oggetto': 'Subject',
    'Il tuo messaggio': 'Your message', 'Invia messaggio': 'Send message', 'Invio in corso…': 'Sending…',
    // footer
    'Contatti': 'Contact', 'Privacy': 'Privacy', 'Termini': 'Terms',
    // La chiave comprende "Dext Lab — " perché il nodo di testo del footer parte
    // dopo lo <span> dell'anno: senza il prefisso non combacia e resta in italiano.
    'Dext Lab — Tecnologia e design su misura.': 'Dext Lab — Tailor-made technology and design.',
    'Privacy Policy': 'Privacy Policy',
    // chat — il primo messaggio non è qui: sta dentro #chatMsgs, che collect()
    // esclude perché contiene testo generato a runtime.
    'Risposte rapide': 'Quick answers',
  };

  Object.assign(EN, {
    'prodotti digitali': 'digital products', '24 ore': '24 hours',
    'Protezione dati': 'Data protection', 'Privacy e protezione dati': 'Privacy and data protection',
    "Cookie banner che funziona davvero, informativa scritta sul serio, registro dei trattamenti del sito. E, per chi ne ha bisogno, l'incarico di DPO esterno.": 'A cookie banner that actually works, a carefully written privacy notice, and a record of website processing activities. External DPO services are also available where needed.',
    'Informative': 'Privacy notices', 'DPO esterno': 'External DPO', 'Come funziona': 'How it works',
    'Come funziona →': 'How it works →', 'Architettura': 'Architecture',
    'Prezzi, lavori e FAQ stanno su PostgreSQL e si cambiano dal pannello, senza toccare il codice.': 'Prices, projects and FAQs are stored in PostgreSQL and can be edited in the dashboard without touching the code.',
    'Gestionale per sagre e feste: cassa, comande in cucina, menu QR e magazzino. La demo è aperta a tutti.': 'Management software for festivals and events: checkout, kitchen orders, QR menus and inventory. The demo is open to everyone.',
    'Azienda vitivinicola a Fosdinovo: le schede dei vini, il territorio e i contatti, in italiano e in inglese.': 'A winery in Fosdinovo: wine profiles, the local area and contact information, in Italian and English.',
    'Ristorante di griglia a Castelnuovo Magra: il menu con i prezzi, la galleria e gli orari, in due lingue.': 'A grill restaurant in Castelnuovo Magra: a priced menu, gallery and opening hours, in two languages.',
    'Cassa e comande': 'Checkout and orders', 'Sito e documentazione': 'Website and documentation',
    'Demo pubblica': 'Public demo', 'Sito bilingue': 'Bilingual website', 'Schede dei vini': 'Wine profiles',
    'Modulo contatti': 'Contact form', 'Mappa su richiesta': 'Map on request',
    'Menu con i prezzi': 'Priced menu', 'Galleria': 'Gallery', 'Orari e mappa': 'Hours and map',
    'Menu QR': 'QR menu', 'Apri menu': 'Open menu', 'Chiudi menu': 'Close menu',
    'Lingua': 'Language', 'Stato del servizio': 'Service status',
    'Impegni di Dext Lab': 'Dext Lab commitments',
    'Scrivici su WhatsApp': 'Message us on WhatsApp', 'Apri le risposte rapide': 'Open quick answers'
  });

  // Pagine pubbliche esterne alla landing: la lingua scelta resta la stessa
  // durante prenotazione, privacy e termini.
  Object.assign(EN, {
    '← Torna al sito': '← Back to the website',
    'Privacy Policy — Dext Lab': 'Privacy Policy — Dext Lab',
    'Informativa sul trattamento dei dati personali di Dext Lab.': 'Information on how Dext Lab processes personal data.',
    'Termini e Condizioni — Dext Lab': 'Terms and Conditions — Dext Lab',
    "Termini e condizioni d'uso del sito e dei servizi Dext Lab.": 'Terms and conditions for using the Dext Lab website and services.',
    'Prenota una call — Dext Lab': 'Book a call — Dext Lab',
    'Scegli giorno e ora per una call gratuita di trenta minuti: nessuna registrazione, conferma immediata.': 'Choose a date and time for a free thirty-minute call: no registration and immediate confirmation.',
    'Il tuo appuntamento — Dext Lab': 'Your appointment — Dext Lab',
    'Appuntamento non trovato — Dext Lab': 'Appointment not found — Dext Lab',
    'Orario, dettagli e disdetta del tuo appuntamento.': 'Time, details and cancellation of your appointment.',
    'Ultimo aggiornamento:': 'Last updated:',
    'Ultimo aggiornamento: agosto 2026': 'Last updated: August 2026',
    'agosto 2026': 'August 2026',
    'Ultimo aggiornamento: dicembre 2026': 'Last updated: December 2026',
    // privacy
    '1. Titolare del trattamento': '1. Data controller',
    '2. Dati raccolti': '2. Data collected',
    'Dal modulo di contatto': 'From the contact form',
    ': nome, email, oggetto e messaggio. Se usi il configuratore, anche le risposte che scegli, perché diventano parte della richiesta.': ': name, email, subject and message. If you use the configurator, the answers you select are also collected because they become part of the request.',
    'nome, email, oggetto e messaggio. Se usi il configuratore, anche le risposte che scegli, perché diventano parte della richiesta.': 'name, email, subject and message. If you use the configurator, the answers you select are also collected because they become part of the request.',
    'Dalla prenotazione di una call': 'When booking a call',
    ": nome, email, il telefono se lo scrivi, le note se le aggiungi, e il giorno e l'ora che scegli.": ': name, email, your phone number if provided, any notes you add, and the date and time you choose.',
    "nome, email, il telefono se lo scrivi, le note se le aggiungi, e il giorno e l'ora che scegli.": 'name, email, your phone number if provided, any notes you add, and the date and time you choose.',
    "Dall'analisi gratuita del sito": 'From the free website check',
    ": l'indirizzo della pagina che chiedi di analizzare e il referto che ne esce. Il referto non dice chi l'ha chiesto, ma chiunque abbia il link può aprirlo. Se nell'indirizzo ci sono dati personali, toglili prima di avviare l'analisi: si leggono nel referto. Chi analizza lo stesso indirizzo entro 24 ore può ricevere lo stesso referto, che può durare 24 mesi se uno di voi accetta di essere ricontattato. L'email la salvo solo se chiedi di riceverlo via email, insieme alla data e all'ora dell'invio e dei consensi che dai: uno per l'invio, uno facoltativo per essere ricontattato. Per limitare gli invii conto anche le richieste verso la stessa email: in quel conteggio è salvata come codice, non in chiaro. Se mi scrivi partendo dal referto, il messaggio resta collegato a quel referto.": ': the address of the page you ask me to check and the report that comes out of it. The report does not say who asked for it, but anyone with the link can open it. If the address contains personal data, remove it before starting the check: it can be read in the report. Anyone who checks the same address within 24 hours may receive the same report, which may last 24 months if one of you agrees to be contacted again. I store your email only if you ask to receive the report by email, together with the date and time of sending and of the consents you give: one for sending, and an optional one for being contacted again. To limit sending, I also count the requests made for the same email: in that counter it is stored as a code, not in plain text. If you write to me from the report, your message stays linked to that report.',
    'Dati tecnici': 'Technical data',
    ": indirizzo IP e browser. Per le statistiche di visita l'indirizzo IP viene": ': IP address and browser. For visitor statistics, the IP address is',
    "indirizzo IP e browser. Per le statistiche di visita l'indirizzo IP viene": 'IP address and browser. For visitor statistics, the IP address is',
    'troncato prima di essere salvato': 'truncated before it is stored',
    ', e quello completo non entra nel database. Resta invece per intero in tre casi, ed è scritto qui perché è la differenza che conta: nei conteggi che limitano le richieste ripetute (anche la semplice apertura della home ne aggiorna uno), insieme a un messaggio del modulo di contatto e insieme a una prenotazione.': ', and the full address is never added to the database. It is kept in full in three cases, stated here because that is the difference that matters: in the counters that limit repeated requests (simply opening the home page updates one too), with a message from the contact form and with a booking.',
    'nessuno sulle pagine pubbliche. Vedi il punto 7.': 'none on public pages. See section 7.',
    ': nessuno sulle pagine pubbliche. Vedi il punto 7.': ': none on public pages. See section 7.',
    '3. Finalità e base giuridica': '3. Purpose and legal basis',
    'Rispondere alle richieste di contatto e gestire gli appuntamenti (esecuzione di misure precontrattuali, art. 6.1.b GDPR).': 'To respond to contact requests and manage appointments (steps taken prior to entering into a contract, Art. 6(1)(b) GDPR).',
    "Fare l'analisi gratuita che chiedi e mostrarti il referto (esecuzione del servizio richiesto, art. 6.1.b).": 'To run the free check you ask for and show you the report (performance of the requested service, Art. 6(1)(b) GDPR).',
    'Mandarti il referto via email, se lo chiedi (consenso, art. 6.1.a).': 'To send you the report by email, if you ask for it (consent, Art. 6(1)(a) GDPR).',
    "Ricontattarti per proporti come sistemare il sito, solo se accetti con una casella a parte (consenso, art. 6.1.a). È facoltativo: il referto lo ricevi anche senza. Puoi ritirare i consensi quando vuoi, scrivendo all'indirizzo qui sopra: quello che è stato fatto prima resta valido.": 'To contact you again and suggest how to fix the website, only if you agree by ticking a separate box (consent, Art. 6(1)(a) GDPR). It is optional: you receive the report without it too. You can withdraw your consents at any time by writing to the address above: what was done before remains valid.',
    'Garantire sicurezza e funzionamento del sito, compreso il limite agli invii ripetuti e il riconoscimento dei messaggi automatici (legittimo interesse, art. 6.1.f).': 'To ensure the security and operation of the website, including limiting repeated submissions and detecting automated messages (legitimate interest, Art. 6(1)(f) GDPR).',
    "Contare le visite in forma aggregata, con l'indirizzo IP già troncato (legittimo interesse, art. 6.1.f). Non è profilazione e non segue nessuno da un sito all'altro.": 'To count visits in aggregate form using an already truncated IP address (legitimate interest, Art. 6(1)(f) GDPR). This is not profiling and does not track anyone across websites.',
    '4. Conservazione': '4. Retention',
    'Messaggi e prenotazioni': 'Messages and bookings',
    "restano finché servono a gestire la richiesta e per gli adempimenti di legge. Puoi chiederne la cancellazione quando vuoi, scrivendo all'indirizzo qui sopra: la eseguo.": 'are retained for as long as needed to handle the request and meet legal obligations. You may ask for their deletion at any time by writing to the address above.',
    "I referti dell'analisi": 'Website check reports',
    "si cancellano da soli 90 giorni dopo l'analisi, o 24 mesi dopo se hai accettato di essere ricontattato. Con il referto si cancellano l'email e i consensi, e il link smette di funzionare. Se me lo chiedi, scrivendo all'indirizzo qui sopra, cancello l'email e i consensi prima della scadenza: per il referto vale allora il termine di 90 giorni. Dopo una cancellazione l'email può restare negli avvisi che ho già ricevuto (vedi il punto 5). Se me lo chiedi, cancello a mano anche quegli avvisi.": 'are deleted automatically 90 days after the check, or 24 months after it if you agreed to be contacted again. Your email and consents are deleted with the report, and the link stops working. If you ask me to, by writing to the address above, I delete your email and consents before then: the 90-day limit then applies to the report. After a deletion, your email may remain in the notices I have already received (see section 5). If you ask me to, I also delete those notices by hand.',
    'I conteggi delle richieste': 'The request counters',
    'valgono per la finestra a cui si riferiscono, al massimo un giorno, e si cancellano da soli entro due giorni dalla fine di quella finestra.': 'apply for the period they cover, one day at most, and are deleted automatically within two days after the end of that period.',
    'Le statistiche di visita': 'Visitor statistics',
    "nascono già senza l'ultima parte dell'indirizzo IP: non c'è un dato completo da cancellare in un secondo momento.": 'are created without the final part of the IP address, so there is no complete address to delete later.',
    'I backup del database': 'Database backups',
    "contengono una copia di tutti questi dati, compresi i conteggi con l'indirizzo IP completo. Quello che viene cancellato dal sito può restarci per un po', finché la copia non esce dalle ultime 14 che il sito conserva.": 'contain a copy of all this data, including the counters with the full IP address. What is deleted from the website may remain there for a while, until that copy is no longer among the last 14 the website keeps.',
    '5. Comunicazione a terzi': '5. Disclosure to third parties',
    'I dati possono essere trattati da fornitori che agiscono come responsabili: chi ospita il sito e il servizio di posta con cui ricevo le notifiche.': 'Data may be processed by service providers acting as processors: the website hosting provider and the email service used to receive notifications.',
    'Non vengono venduti né ceduti per marketing, e non c’è nessuna profilazione pubblicitaria.': 'Data is never sold or disclosed for marketing, and no advertising profiling takes place.',
    "Per misurare la velocità, l'analisi gratuita manda a Google (servizio PageSpeed Insights) l'indirizzo della pagina analizzata, e Google la apre dai propri server. Google riceve l'indirizzo completo, compreso quello che segue il \"?\". Non riceve il tuo indirizzo IP né l'email che lasci per il referto: la richiesta parte dal server di questo sito, non dal tuo browser.": 'To measure speed, the free check sends Google (the PageSpeed Insights service) the address of the page being checked, and Google opens it from its own servers. Google receives the full address, including anything after the "?". It does not receive your IP address or the email you leave for the report: the request comes from the server of this website, not from your browser.',
    "Il referto via email e, se accetti di essere ricontattato, l'avviso che ricevo io passano dallo stesso servizio di posta delle notifiche.": 'The report by email and, if you agree to be contacted again, the notice I receive go through the same email service as the notifications.',
    "L'avviso di chi accetta di essere ricontattato mi arriva anche su Telegram: a Telegram vengono trasmessi l'email, il nome del sito analizzato, il link al referto e l'esito dei controlli.": 'When someone agrees to be contacted again, the notice also reaches me on Telegram: the email, the name of the website checked, the link to the report and the results of the checks are transmitted to Telegram.',
    '6. I tuoi diritti': '6. Your rights',
    'Puoi richiedere accesso, rettifica, cancellazione, limitazione, portabilità e opposizione scrivendo a': 'You may request access, rectification, erasure, restriction, portability and object to processing by writing to',
    'Hai diritto di reclamo al Garante per la protezione dei dati personali.': 'You have the right to lodge a complaint with the Italian Data Protection Authority.',
    '. Hai diritto di reclamo al Garante per la protezione dei dati personali.': '. You have the right to lodge a complaint with the Italian Data Protection Authority.',
    '7. Cookie': '7. Cookies',
    'Le pagine pubbliche di questo sito non impostano nessun cookie.': 'The public pages of this website do not set any cookies.',
    "Niente cookie di analisi, niente cookie di profilazione, nessun servizio di terze parti che li imposti per conto suo: per questo non c'è nessun consenso da chiedere e nessun banner che lo chieda.": 'There are no analytics or profiling cookies and no third-party service sets them independently; therefore no consent or consent banner is required.',
    "Cookie tecnici esistono solo nell'area riservata, dopo un accesso: servono a mantenere la sessione e a proteggere i form da richieste non autorizzate. Senza di essi il pannello non potrebbe funzionare, e riguardano soltanto chi vi accede.": 'Technical cookies exist only in the restricted area after sign-in. They maintain the session and protect forms against unauthorised requests. The dashboard could not work without them, and they only concern authorised users.',
    // termini
    'Termini e Condizioni': 'Terms and Conditions',
    '1. Oggetto': '1. Scope',
    "Questi termini regolano l'uso del sito dextlab.it e i servizi di realizzazione siti web, web app, e-commerce e consulenza informatica offerti da": 'These terms govern the use of dextlab.it and the website, web app, e-commerce and IT consulting services offered by',
    '2. Servizi': '2. Services',
    'Ogni progetto è definito da un preventivo o contratto specifico che indica ambito, tempi, costi e modalità di consegna. I contenuti del sito hanno valore informativo e non costituiscono offerta vincolante.': 'Each project is defined by a specific quotation or contract setting out scope, timeline, costs and delivery terms. Website content is for information only and does not constitute a binding offer.',
    '3. Preventivi e pagamenti': '3. Quotations and payments',
    'Il preventivo è gratuito e senza impegno.': 'The quotation is free and non-binding.',
    "Condizioni economiche, acconti e scadenze sono concordati per iscritto prima dell'inizio dei lavori.": 'Commercial terms, deposits and payment dates are agreed in writing before work begins.',
    '4. Proprietà intellettuale': '4. Intellectual property',
    "Salvo diverso accordo, alla consegna e al saldo il cliente acquisisce i diritti d'uso sul prodotto realizzato. Loghi, marchi e contenuti forniti dal cliente restano di sua proprietà.": 'Unless otherwise agreed, upon delivery and full payment the client acquires the rights to use the completed product. Logos, trademarks and content supplied by the client remain their property.',
    '5. Responsabilità': '5. Liability',
    'Dext Lab si impegna a fornire i servizi con diligenza professionale. Non è responsabile per disservizi dovuti a terzi (hosting, fornitori esterni) o a un uso improprio del prodotto.': 'Dext Lab undertakes to provide services with professional care. It is not liable for disruptions caused by third parties (hosting or external providers) or improper use of the product.',
    '6. Recesso e modifiche': '6. Withdrawal and amendments',
    'Le condizioni di recesso sono definite nel singolo contratto. Dext Lab può aggiornare questi termini; la versione vigente è quella pubblicata su questa pagina.': 'Withdrawal terms are defined in each contract. Dext Lab may update these terms; the current version is the one published on this page.',
    '7. Legge applicabile': '7. Governing law',
    'I presenti termini sono regolati dalla legge italiana. Per ogni controversia è competente il foro del luogo di residenza/sede del titolare, salvo norme inderogabili a tutela del consumatore.': 'These terms are governed by Italian law. Any dispute is subject to the court having jurisdiction where the provider resides or is established, without prejudice to mandatory consumer protection rules.',
    '8. Contatti': '8. Contact',
    'Per qualsiasi domanda:': 'For any questions:',
    // prenotazione
    'Due passaggi, un minuto': 'Two steps, one minute',
    'Parliamo del tuo': "Let's talk about your",
    'Scegli un orario che ti va bene: mi racconti cos’hai in mente, ti dico come lo farei, quanto costa e quanto ci vuole. Senza giri di parole e senza impegno.': 'Choose a time that suits you: tell me what you have in mind and I will explain how I would build it, what it costs and how long it takes. Straightforward and non-binding.',
    "Scegli un orario che ti va bene: mi racconti cos'hai in mente, ti dico come lo farei, quanto costa e quanto ci vuole. Senza giri di parole e senza impegno.": 'Choose a time that suits you: tell me what you have in mind and I will explain how I would build it, what it costs and how long it takes. Straightforward and non-binding.',
    'gratis, senza impegno e senza preventivo da firmare': 'free, non-binding, with no quotation to sign',
    'Niente registrazione': 'No registration',
    'nome, email e basta: nessun account da creare': 'just your name and email: no account to create',
    'Sposti quando vuoi': 'Reschedule whenever you like',
    'con un clic dal link che ti arriva, fino al giorno stesso': 'with one click from the link you receive, up to the same day',
    'Le prenotazioni online sono chiuse in questo momento. Scrivimi a': 'Online booking is currently closed. Write to me at',
    'e troviamo un orario: rispondo entro 24 ore.': 'and we will find a time: I reply within 24 hours.',
    'Hai scelto': 'You selected',
    'minuti · ora italiana': 'minutes · Italy time',
    'Cambia orario': 'Change time',
    'Ultimo passaggio': 'Final step',
    'Due campi obbligatori. Il resto serve solo a farmi arrivare preparato.': 'Two required fields. The rest simply helps me come prepared.',
    'Non compilare': 'Do not fill in',
    'Nome e cognome': 'Full name',
    'Telefono (se preferisci essere chiamato)': 'Phone (if you prefer a call)',
    'Di cosa parliamo? (facoltativo)': 'What shall we discuss? (optional)',
    'Confermo l’appuntamento': 'Confirm appointment',
    'Subito dopo ti arriva un’email con l’orario, l’evento per il calendario e un link per spostare o disdire. Non uso il tuo indirizzo per altro e non finisce a nessuno:': 'You will immediately receive an email with the time, a calendar event and a link to reschedule or cancel. I do not use your address for anything else or share it with anyone:',
    'Il primo libero': 'First available',
    'Scegli questo': 'Choose this',
    "…oppure prendi l'orario che preferisci": '…or choose the time you prefer',
    'Questo appuntamento non c’è': 'This appointment does not exist',
    'Il link non corrisponde a nessun appuntamento. Può essere incompleto, o copiato a metà. Se ti serve un orario,': 'The link does not match any appointment. It may be incomplete or only partially copied. If you need a time,',
    'l’agenda è qui': 'the booking page is here',
    'Appuntamento spostato': 'Appointment rescheduled',
    'Appuntamento confermato': 'Appointment confirmed',
    'Appuntamento disdetto': 'Appointment cancelled',
    'Ti arriva un’email': 'You will receive an email',
    'con l’orario, l’evento per il calendario e il link a questa pagina.': 'with the time, a calendar event and a link to this page.',
    'Ti chiamo io': 'I will call you',
    'Se ti cambia un impegno': 'If your plans change',
    'sposti o disdici da qui, fino al giorno stesso.': 'you can reschedule or cancel here, up to the same day.',
    'Quando': 'When', 'A nome di': 'Booked for', 'Telefono': 'Phone', 'Note': 'Notes',
    'Aggiungi al calendario': 'Add to calendar',
    'Sposta a un altro orario': 'Reschedule',
    'Disdici l’appuntamento': 'Cancel appointment',
    'Scegli il nuovo orario': 'Choose a new time',
    'L’appuntamento di adesso resta valido finché non ne scegli un altro.': 'Your current appointment remains valid until you select another one.',
    'Hai cambiato idea?': 'Changed your mind?',
    'Torna alla scheda': 'Back to appointment details',
    'Se ti serve un altro orario,': 'If you need another time,',
    'Richiesta non valida.': 'Invalid request.',
    'Serve il nome.': 'Please enter your name.',
    'Controlla l’indirizzo email: è dove arriva la conferma.': 'Check the email address: that is where the confirmation will be sent.'
  });

  // Analisi gratuita del sito: le pagine /analisi e /analisi/<id>. Le frasi del
  // referto sono quelle di src/lib/analisi/testi.ts, e `npm run analisi` controlla
  // che ci siano tutte.
  Object.assign(EN, {
    // /analisi
    'Analisi gratuita del tuo sito — Dext Lab': 'Free check of your website — Dext Lab',
    'Scrivi l’indirizzo del tuo sito e scopri gratis come va su velocità, telefono, Google, sicurezza e privacy. Il referto è subito online, senza registrazione.': 'Enter your website address and find out for free how it does on speed, mobile, Google, security and privacy. The report is online right away, no registration.',
    'Analisi gratuita': 'Free site check',
    'Come sta il tuo': 'How is your', 'sito?': 'website doing?',
    'Scrivi l’indirizzo: controllo cinque cose che contano per chi ti cerca e ti dico cosa ho trovato, in parole semplici.': 'Enter the address: I check five things that matter to people looking for you and tell you what I found, in plain words.',
    'Il tuo sito, es. miosito.it': 'Your website, e.g. mysite.com',
    'Analizza': 'Check it', 'Analisi in corso…': 'Checking…',
    'Gratis e senza registrazione: il referto si apre subito, senza lasciare l’email.': 'Free, no registration: the report opens right away, without leaving your email.',
    'Analisi in corso: può volerci fino a un minuto. Resta su questa pagina.': 'Check in progress: it can take up to a minute. Stay on this page.',
    'Ci vuole ancora un momento: l’analisi è in corso. Resta su questa pagina.': 'Just a little longer: the check is still running. Stay on this page.',
    'Il referto è pronto: lo sto aprendo.': 'The report is ready: opening it now.',
    'Scrivi l’indirizzo del tuo sito, per esempio miosito.it.': 'Enter your website address, for example mysite.com.',
    'Questo indirizzo non sembra giusto. Controllalo: deve essere come miosito.it.': 'This address does not look right. Please check it: it should look like mysite.com.',
    'Posso analizzare solo siti web: l’indirizzo può iniziare con http:// o https://, non con altro.': 'I can only check websites: the address can start with http:// or https://, nothing else.',
    'Togli dall’indirizzo i due punti e il numero che segue: analizzo solo le porte standard dei siti.': 'Remove the colon and the number after it from the address: I only check the standard website ports.',
    'Sembra un’email, o un indirizzo con un nome utente. Scrivi solo il sito, per esempio miosito.it.': 'This looks like an email, or an address with a username. Enter just the website, for example mysite.com.',
    'Questo non è un indirizzo pubblico. Controlla che ci sia la parte finale, per esempio miosito.it.': 'This is not a public address. Check that the ending is there, for example mysite.com.',
    'Questo indirizzo porta a una rete interna, non a un sito pubblico: non posso analizzarlo.': 'This address leads to an internal network, not to a public website: I cannot check it.',
    'Da questa connessione sono arrivate troppe analisi. Riprova tra un’ora.': 'Too many checks have come from this connection. Try again in an hour.',
    'Non riesco a raggiungere il sito. Controlla che l’indirizzo sia giusto e che si apra dal tuo browser.': 'I cannot reach the website. Check that the address is right and that it opens in your browser.',
    'Il sito ci mette troppo a rispondere e mi sono fermato. Riprova tra qualche minuto.': 'The website is taking too long to respond, so I stopped. Try again in a few minutes.',
    'L’indirizzo rimanda troppe volte a un altro. Apri il sito nel browser e copia l’indirizzo che vedi alla fine.': 'The address redirects too many times. Open the website in your browser and copy the address you end up on.',
    'L’analisi non è riuscita per un problema da questa parte, non del tuo sito. Riprova tra qualche minuto.': 'The check failed because of a problem on my side, not with your website. Try again in a few minutes.',
    'Non ho ricevuto risposta. Controlla la connessione e riprova.': 'I did not get a response. Check your connection and try again.',
    'Cosa controllo': 'What I check', 'analisi in corso': 'check in progress',
    'Quanto ci mette ad aprirsi, con il test di Google.': 'How long it takes to open, using Google’s test.',
    'Se la pagina si adatta allo schermo.': 'Whether the page fits the screen.',
    'Titolo, descrizione e se può comparire nei risultati.': 'Title, description and whether it can appear in results.',
    'Connessione protetta e certificato.': 'Secure connection and certificate.',
    'Cosa si carica appena si apre la pagina.': 'What loads as soon as the page opens.',
    'Il tuo referto': 'Your report', 'Si apre da solo appena è pronto.': 'It opens by itself as soon as it is ready.',
    'Analizzo solo la pagina che scrivi. Il suo indirizzo viene inviato a Google per il test di velocità.': 'I only check the page you enter. Its address is sent to Google for the speed test.',
    // le stesse frasi senza PAGESPEED_API_KEY
    'Scrivi l’indirizzo del tuo sito e scopri gratis come va su telefono, Google, sicurezza e privacy. Il referto è subito online, senza registrazione.': 'Enter your website address and find out for free how it does on mobile, Google, security and privacy. The report is online right away, no registration.',
    'Scrivi l’indirizzo: controllo quattro cose che contano per chi ti cerca e ti dico cosa ho trovato, in parole semplici.': 'Enter the address: I check four things that matter to people looking for you and tell you what I found, in plain words.',
    'Analizzo solo la pagina che scrivi.': 'I only check the page you enter.',
    // /analisi/<id>
    'Il referto del sito — Dext Lab': 'Website report — Dext Lab',
    'Il risultato dell’analisi gratuita di un sito: velocità, telefono, Google, sicurezza e privacy.': 'The result of a free website check: speed, mobile, Google, security and privacy.',
    '← Analizza un altro sito': '← Check another website',
    'Referto di Dext Lab': 'Dext Lab report',
    'Data dell’analisi': 'Date of the check', 'Pagina analizzata': 'Page checked',
    'Indirizzo di questo referto': 'Address of this report',
    'Riepilogo dei controlli': 'Summary of the checks',
    'Punteggio di velocità di Google, su 100': 'Google’s speed score, out of 100',
    'Il contenuto principale compare dopo': 'The main content appears after', 'secondi': 'seconds',
    'Per questo controllo non ci sono altri dettagli.': 'There are no further details for this check.',
    'Cosa rischi': 'What you risk', 'Servizi trovati:': 'Services found:',
    'Questo è un controllo automatico di una sola pagina: non è un parere legale né una verifica completa del sito.': 'This is an automatic check of a single page: it is neither legal advice nor a complete audit of the website.',
    'Per il suo test Google apre la pagina dai propri server: un sito può mostrargli qualcosa di diverso da quello che vedi tu, per esempio il banner dei cookie.': 'For its test Google opens the page from its own servers: a website may show it something different from what you see, for example the cookie banner.',
    'Vuoi una mano?': 'Need a hand?',
    'Ti spiego cosa farei e da dove partirei. Rispondo entro 24 ore, senza impegno.': 'I will explain what I would do and where I would start. I reply within 24 hours, no commitment.',
    'Sistemiamolo insieme': 'Let’s fix it together',
    'Ricevi il referto via email': 'Get the report by email',
    'Ti mando il riepilogo dei controlli e il link al referto.': 'I will send you the summary of the checks and the link to the report.',
    'Voglio ricevere questo referto via email (necessario per l’invio).': 'I want to receive this report by email (required to send it).',
    'Dext Lab può ricontattarmi per propormi come sistemare il sito (facoltativo).': 'Dext Lab may contact me to suggest how to fix the website (optional).',
    'Inviami il referto': 'Send me the report',
    'Come tratto i tuoi dati:': 'How I handle your data:',
    'Referto inviato. Se non lo vedi tra qualche minuto, guarda nella posta indesiderata.': 'Report sent. If you do not see it in a few minutes, check your spam folder.',
    'La richiesta è registrata, ma l’email non è partita. Intanto salva l’indirizzo di questa pagina: il referto è qui.': 'Your request is saved, but the email was not sent. In the meantime, save the address of this page: the report is here.',
    'Controlla l’indirizzo email: è dove arriva il referto.': 'Check the email address: that is where the report will be sent.',
    'Per l’invio serve la prima casella: spuntala e riprova.': 'The first box is needed to send the report: tick it and try again.',
    'Sono arrivate troppe richieste. Riprova più tardi.': 'Too many requests have come in. Try again later.',
    'Questo referto non è più disponibile. Per riceverlo fai una nuova analisi.': 'This report is no longer available. To receive it, run a new check.',
    'L’invio non è riuscito, e il problema è da questa parte. Riprova tra qualche minuto: il referto resta su questa pagina.': 'Sending failed, and the problem is on my side. Try again in a few minutes: the report stays on this page.',
    'Referto non trovato': 'Report not found', 'Referto non trovato — Dext Lab': 'Report not found — Dext Lab',
    'Il link non è completo, o è stato copiato a metà. Controllalo, oppure fai una nuova analisi: è gratis.': 'The link is incomplete or was only partly copied. Check it, or run a new check: it is free.',
    'Referto scaduto': 'Report expired', 'Referto scaduto — Dext Lab': 'Report expired — Dext Lab',
    'I referti si cancellano da soli dopo un certo periodo: questo non c’è più, oppure il link è sbagliato. Puoi fare subito una nuova analisi: è gratis.': 'Reports are deleted automatically after a certain time: this one is gone, or the link is wrong. You can run a new check right now: it is free.',
    'Referto non disponibile in questo momento': 'Report unavailable right now',
    'Referto non disponibile in questo momento — Dext Lab': 'Report unavailable right now — Dext Lab',
    'C’è un problema da questa parte, non nel tuo link. Riprova tra qualche minuto.': 'There is a problem on my side, not with your link. Try again in a few minutes.',
    'Fai una nuova analisi': 'Run a new check',
    // testi.ts: aree e semafori
    'Velocità su telefono': 'Speed on mobile',
    'Uso da telefono': 'Use on mobile',
    'Presenza su Google': 'Presence on Google',
    'Sicurezza': 'Security',
    'Privacy e cookie': 'Privacy and cookies',
    'Nessun problema rilevato': 'No problems detected',
    'Da verificare': 'To be checked',
    'Da sistemare': 'To be fixed',
    'Non valutato': 'Not assessed',
    // testi.ts: velocità
    'Nel test di Google su telefono la pagina ottiene un buon punteggio di velocità.': 'In Google’s mobile test the page gets a good speed score.',
    'Nel test di Google su telefono la pagina ottiene un punteggio di velocità intermedio.': 'In Google’s mobile test the page gets a middling speed score.',
    'Con una connessione debole, chi ti cerca dal telefono può dover aspettare.': 'On a weak connection, people looking for you on their phone may have to wait.',
    'Nel test di Google su telefono la pagina ottiene un punteggio di velocità basso.': 'In Google’s mobile test the page gets a low speed score.',
    'Chi ti cerca dal telefono può stancarsi di aspettare e passare a un altro sito.': 'People looking for you on their phone may get tired of waiting and move on to another website.',
    'Analisi della velocità non disponibile al momento.': 'Speed check not available at the moment.',
    // testi.ts: telefono
    'La pagina è impostata per adattarsi allo schermo del telefono.': 'The page is set up to fit a phone screen.',
    'Non siamo riusciti a leggere la pagina del sito, ma nel test di Google risulta impostata per lo schermo del telefono.': 'We could not read the website’s page, but in Google’s test it is set up for a phone screen.',
    'Alla pagina manca l’impostazione che la adatta allo schermo del telefono.': 'The page lacks the setting that makes it fit a phone screen.',
    'Sul telefono il sito può apparire rimpicciolito, e per leggere o toccare un pulsante bisogna ingrandire con le dita.': 'On a phone the website may look shrunken, and people have to pinch to zoom to read or tap a button.',
    'La pagina ha un’impostazione per i telefoni, ma non segue la larghezza dello schermo.': 'The page has a setting for phones, but it does not follow the width of the screen.',
    'Su alcuni telefoni i testi possono risultare piccoli, o una parte della pagina può restare fuori dallo schermo.': 'On some phones text may look small, or part of the page may fall outside the screen.',
    'Non abbiamo trovato la solita impostazione che adatta la pagina al telefono, ma altri segnali dicono che potrebbe adattarsi lo stesso: è da verificare.': 'We did not find the usual setting that adapts the page to phones, but other signs suggest it may adapt anyway: this needs checking.',
    'Se non si adatta, chi la apre dal telefono deve ingrandire per leggere.': 'If it does not adapt, people who open it on a phone have to zoom in to read.',
    'Il test di Google segnala un problema in come la pagina si adatta al telefono.': 'Google’s test reports a problem with how the page adapts to phones.',
    'Sul telefono la pagina può essere scomoda da leggere o lenta a rispondere al tocco.': 'On a phone the page may be awkward to read or slow to respond to taps.',
    'Il test di Google segnala testi troppo piccoli per leggerli bene sul telefono.': 'Google’s test reports text that is too small to read comfortably on a phone.',
    'Chi cerca orari, prezzi o indirizzo può fare fatica a trovarli.': 'People looking for opening hours, prices or your address may struggle to find them.',
    'Il test di Google segnala link o pulsanti troppo piccoli o troppo vicini fra loro.': 'Google’s test reports links or buttons that are too small or too close together.',
    'Sul telefono è facile toccare la voce sbagliata.': 'On a phone it is easy to tap the wrong item.',
    'Non siamo riusciti a leggere la pagina del sito, quindi non sappiamo come si vede dal telefono.': 'We could not read the website’s page, so we do not know how it looks on a phone.',
    // testi.ts: Google
    'La pagina ha un titolo e una descrizione, e non chiede a Google di restarne fuori.': 'The page has a title and a description, and does not ask Google to leave it out.',
    'La pagina chiede a Google di non comparire nei risultati di ricerca.': 'The page asks Google not to show it in search results.',
    'Chi ti cerca su Google può non trovare questa pagina. A volte è un’impostazione rimasta da quando il sito era in costruzione.': 'People searching for you on Google may not find this page. Sometimes this setting is left over from when the website was under construction.',
    'Alla pagina manca il titolo che Google usa nei risultati di ricerca.': 'The page lacks the title that Google uses in search results.',
    'Google ne ricava uno da solo, e può non dire chi sei o cosa fai.': 'Google makes one up by itself, and it may not say who you are or what you do.',
    'Alla pagina manca la descrizione che Google può mostrare sotto il titolo.': 'The page lacks the description that Google can show under the title.',
    'Google sceglie da solo un pezzo di testo, e può non essere quello che ti presenta meglio.': 'Google picks a piece of text by itself, and it may not be the one that presents you best.',
    'Nel codice della pagina manca il titolo o la descrizione, ma il sito può aggiungerli mentre si apre: è da verificare cosa vede Google.': 'The title or the description is missing from the page’s code, but the website may add them while it opens: what Google sees needs checking.',
    'Se mancano davvero, Google sceglie da solo il testo da mostrare nei risultati.': 'If they really are missing, Google chooses by itself the text to show in results.',
    'Non siamo riusciti a leggere la pagina del sito, quindi non sappiamo cosa ci trova Google.': 'We could not read the website’s page, so we do not know what Google finds there.',
    // testi.ts: sicurezza
    'Il sito usa una connessione protetta (HTTPS), con un certificato valido, e chiede ai browser di usare sempre quella.': 'The website uses a secure connection (HTTPS), with a valid certificate, and asks browsers to always use it.',
    'Il sito usa una connessione protetta (HTTPS), con un certificato valido.': 'The website uses a secure connection (HTTPS), with a valid certificate.',
    'La pagina si apre senza connessione protetta (HTTPS).': 'The page opens without a secure connection (HTTPS).',
    'I browser possono segnalarla come «Non sicura», e i dati scritti in un modulo possono viaggiare senza protezione.': 'Browsers may flag it as “Not secure”, and data typed into a form may travel unprotected.',
    'Il certificato di sicurezza non ha superato il nostro controllo: può essere scaduto, intestato a un altro indirizzo o installato in modo incompleto.': 'The security certificate did not pass our check: it may be expired, issued for another address or not fully installed.',
    'Chi apre il sito può trovarsi davanti un avviso del browser al posto della pagina.': 'People opening the website may see a browser warning instead of the page.',
    'Chi scrive l’indirizzo con http:// non viene portato subito alla versione protetta.': 'People who type the address with http:// are not taken straight to the secure version.',
    'Chi arriva da un vecchio link può navigare senza protezione, anche se il sito la offre.': 'People arriving from an old link may browse without protection, even though the website offers it.',
    'Il sito non chiede ai browser di usare sempre la connessione protetta.': 'The website does not ask browsers to always use the secure connection.',
    'Su una rete non affidabile, come un Wi-Fi pubblico, il primo collegamento può avvenire senza protezione.': 'On an untrusted network, such as public Wi-Fi, the first connection may happen without protection.',
    // testi.ts: privacy
    'All’apertura della pagina non risultano servizi di tracciamento fra quelli che conosciamo, e c’è un link all’informativa privacy.': 'When the page opens we see none of the tracking services we know, and there is a link to the privacy notice.',
    'Nel codice della pagina non risultano servizi di tracciamento fra quelli che conosciamo, e c’è un link all’informativa privacy.': 'In the page’s code we see none of the tracking services we know, and there is a link to the privacy notice.',
    'Appena si apre la pagina si carica il Meta Pixel, lo strumento pubblicitario di Facebook e Instagram, prima che il visitatore possa scegliere.': 'As soon as the page opens it loads the Meta Pixel, the advertising tool of Facebook and Instagram, before the visitor can choose.',
    'Le linee guida del Garante chiedono il consenso prima di usare strumenti di tracciamento pubblicitario.': 'The guidelines of the Italian Data Protection Authority require consent before using advertising tracking tools.',
    'Google Analytics riceve i dati della visita appena si apre la pagina, prima che il visitatore possa scegliere e senza indicazioni sul consenso.': 'Google Analytics receives data about the visit as soon as the page opens, before the visitor can choose and with no indication about consent.',
    'Le linee guida del Garante chiedono il consenso prima di usare strumenti di analisi che possono riconoscere il singolo visitatore.': 'The guidelines of the Italian Data Protection Authority require consent before using analytics tools that can recognise an individual visitor.',
    'Appena si apre la pagina si caricano servizi esterni che possono misurare o seguire chi la visita, e non abbiamo trovato un banner per i cookie.': 'As soon as the page opens it loads external services that can measure or follow visitors, and we did not find a cookie banner.',
    'Per i servizi che tracciano, le linee guida del Garante chiedono il consenso prima che partano: senza banner il visitatore non può darlo né rifiutarlo.': 'For services that track, the guidelines of the Italian Data Protection Authority require consent before they start: without a banner the visitor can neither give nor refuse it.',
    'Appena si apre la pagina si caricano servizi esterni che possono misurare o seguire chi la visita: è da verificare se raccolgono dati prima del consenso.': 'As soon as the page opens it loads external services that can measure or follow visitors: whether they collect data before consent needs checking.',
    'Per i servizi che tracciano, le linee guida del Garante chiedono il consenso prima che partano.': 'For services that track, the guidelines of the Italian Data Protection Authority require consent before they start.',
    'Google Analytics si collega appena si apre la pagina, con i parametri che Google prevede per il consenso: è da verificare se il consenso viene gestito davvero e cosa parte prima della scelta del visitatore.': 'Google Analytics connects as soon as the page opens, with the parameters Google provides for consent: whether consent is really handled, and what starts before the visitor chooses, needs checking.',
    'Le linee guida del Garante chiedono il consenso prima: se non è gestito, i dati della visita possono partire lo stesso.': 'The guidelines of the Italian Data Protection Authority require consent first: if it is not handled, data about the visit may be sent anyway.',
    'Nel codice della pagina ci sono servizi esterni che possono misurare o seguire chi la visita: è da verificare se partono prima del consenso.': 'The page’s code contains external services that can measure or follow visitors: whether they start before consent needs checking.',
    'La pagina richiama i caratteri di scrittura dai server di Google: è da verificare se l’informativa lo dice.': 'The page fetches its fonts from Google’s servers: whether the privacy notice says so needs checking.',
    'Quando si caricano, l’indirizzo IP del visitatore arriva a Google. Si evita tenendo i caratteri sul proprio sito.': 'When they load, the visitor’s IP address reaches Google. Keeping the fonts on your own website avoids this.',
    'Nel codice della pagina non abbiamo trovato un link all’informativa privacy: è da verificare se c’è e se si trova facilmente.': 'In the page’s code we did not find a link to the privacy notice: whether there is one, and whether it is easy to find, needs checking.',
    'Se il sito raccoglie dati, anche solo con un modulo di contatto, chi lo visita deve poter sapere come vengono usati.': 'If the website collects data, even just through a contact form, visitors must be able to know how it is used.',
    'La pagina è molto pesante e non l’abbiamo letta fino in fondo: quello che riguarda cookie e privacy è da verificare.': 'The page is very heavy and we did not read it to the end: anything about cookies and privacy needs checking.',
    'Non siamo riusciti a leggere la pagina del sito, quindi non sappiamo dire come tratta cookie e privacy.': 'We could not read the website’s page, so we cannot say how it handles cookies and privacy.'
  });

  function translatedText(key) {
    const normalizedKey = key.replace(/\s+/g, ' ');
    if (EN[key]) return EN[key];
    if (EN[normalizedKey]) return EN[normalizedKey];
    const weeks = normalizedKey.match(/^circa (\d+) settiman[ae]$/);
    if (weeks) return `about ${weeks[1]} ${weeks[1] === '1' ? 'week' : 'weeks'}`;
    const uptimeSingular = {
      '1 minuto': '1 minute',
      '1 ora': '1 hour',
      '1 giorno': '1 day',
    };
    if (uptimeSingular[normalizedKey]) return uptimeSingular[normalizedKey];
    const uptime = normalizedKey.match(/^(\d+) (minuti|ore|giorni)$/);
    if (uptime) return `${uptime[1]} ${{ minuti: 'minutes', ore: 'hours', giorni: 'days' }[uptime[2]]}`;
    if (normalizedKey.startsWith('Schermata del sito ')) return normalizedKey.replace('Schermata del sito ', 'Screenshot of ');
    if (normalizedKey.startsWith('Apri il sito ') && normalizedKey.endsWith(' in una nuova scheda')) {
      return normalizedKey.replace('Apri il sito ', 'Open ').replace(' in una nuova scheda', ' in a new tab');
    }
    if (/^Progetto \d+$/.test(normalizedKey)) return normalizedKey.replace('Progetto', 'Project');
    if (/^Altri \d+ giorni$/.test(normalizedKey)) return normalizedKey.replace('Altri', 'Another').replace('giorni', 'days');
    if (normalizedKey === 'oggi') return 'today';
    if (normalizedKey === 'domani') return 'tomorrow';
    const termsPrefix = "Questi termini regolano l'uso del sito dextlab.it e i servizi di realizzazione siti web, web app, e-commerce e consulenza informatica offerti da";
    if (normalizedKey.startsWith(termsPrefix)) {
      return normalizedKey.replace(termsPrefix, 'These terms govern the use of dextlab.it and the website, web app, e-commerce and IT consulting services offered by');
    }
    const disclosurePrefix = 'I dati possono essere trattati da fornitori che agiscono come responsabili: chi ospita il sito e il servizio di posta con cui ricevo le notifiche.';
    if (normalizedKey.startsWith(disclosurePrefix)) {
      const telegram = normalizedKey.includes('Telegram')
        ? ' New-message notifications are also sent through Telegram: the name, email, subject and opening part of the message are transmitted to Telegram. The same goes for bookings: name, email, your phone number if provided, any notes you add, and the day, time and length of the call.'
        : '';
      return 'Data may be processed by service providers acting as processors: the website hosting provider and the email service used to receive notifications.' + telegram + ' Data is never sold or disclosed for marketing, and no advertising profiling takes place.';
    }
    const dateWords = {
      lunedì: 'Monday', martedì: 'Tuesday', mercoledì: 'Wednesday', giovedì: 'Thursday',
      venerdì: 'Friday', sabato: 'Saturday', domenica: 'Sunday', gennaio: 'January',
      febbraio: 'February', marzo: 'March', aprile: 'April', maggio: 'May', giugno: 'June',
      luglio: 'July', agosto: 'August', settembre: 'September', ottobre: 'October',
      novembre: 'November', dicembre: 'December', alle: 'at'
    };
    // «22 dicembre 2026» e «3,2»: la data e i secondi del referto dell'analisi.
    if (/^\d{1,2} [a-z]+ \d{4}$/.test(normalizedKey)) {
      return normalizedKey.replace(/[a-z]+/, (mese) => dateWords[mese] || mese);
    }
    if (/^\d+,\d+$/.test(normalizedKey)) return normalizedKey.replace(',', '.');
    if (/^(lunedì|martedì|mercoledì|giovedì|venerdì|sabato|domenica)(?:\s|$)/.test(normalizedKey)) {
      return normalizedKey.split(' ').map((word) => dateWords[word] || word).join(' ');
    }
    return key;
  }

  const placeholders = {
    'Scrivi un messaggio…': 'Type a message…',
    'Il tuo messaggio': 'Your message',
    'Scrivi qui il nome': 'Type the name here',
  };

  const orig = new Map(); // node -> original italian text
  const titleIt = document.title;
  const description = document.querySelector('meta[name="description"]');
  const descriptionIt = description?.getAttribute('content') || '';
  let collected = false;

  function collect() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentNode;
        if (!p) return NodeFilter.FILTER_REJECT;
        const tag = p.nodeName;
        if (tag === 'SCRIPT' || tag === 'STYLE') return NodeFilter.FILTER_REJECT;
        // Contenuti dinamici: la chat, e i siti d'esempio che nome.js traduce da sé.
        if (p.closest('#chatMsgs, [data-testi-propri]')) return NodeFilter.FILTER_REJECT;
        return n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    let node;
    while ((node = walker.nextNode())) orig.set(node, node.nodeValue);
    collected = true;
  }

  function apply(lang) {
    if (!collected) collect();
    orig.forEach((itText, node) => {
      const key = itText.trim();
      if (lang === 'en') {
        node.nodeValue = itText.replace(key, translatedText(key));
      } else {
        node.nodeValue = itText;
      }
    });
    // Preserve original accessible labels, just like visible text.
    document.querySelectorAll('[aria-label], img[alt]').forEach((el) => {
      ['aria-label', 'alt'].forEach((attr) => {
        if (!el.hasAttribute(attr)) return;
        const original = `data-i18n-${attr}`;
        if (!el.hasAttribute(original)) el.setAttribute(original, el.getAttribute(attr));
        const it = el.getAttribute(original);
        el.setAttribute(attr, lang === 'en' ? translatedText(it) : it);
      });
    });
    // placeholders
    document.querySelectorAll('[placeholder]').forEach((el) => {
      const ph = el.getAttribute('data-ph-it') || el.getAttribute('placeholder');
      if (!el.getAttribute('data-ph-it')) el.setAttribute('data-ph-it', ph);
      const base = el.getAttribute('data-ph-it');
      el.setAttribute('placeholder', lang === 'en' && placeholders[base] ? placeholders[base] : base);
    });
    document.documentElement.lang = lang;
    document.title = lang === 'en' ? translatedText(titleIt) : titleIt;
    if (description) {
      description.setAttribute('content', lang === 'en' ? translatedText(descriptionIt) : descriptionIt);
    }
    window.__dextLang = lang;
    document.querySelectorAll('.lang-btn').forEach((b) =>
      b.classList.toggle('active', b.dataset.lang === lang)
    );
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  }

  function init() {
    let lang = 'it';
    try {
      lang = localStorage.getItem('dl_lang') || 'it';
    } catch (e) {}
    if (lang === 'en') apply('en');
    else apply('it');

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const l = btn.dataset.lang;
        try {
          localStorage.setItem('dl_lang', l);
        } catch (e) {}
        apply(l);
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
