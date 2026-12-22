# Analisi gratuita del sito: design

Data: 2026-12-21. Stato: decisioni confermate da Samuele il 2026-12-21, in attesa di approvazione finale.

## Perché

L'obiettivo di Samuele è **più richieste di preventivo da dextlab.it**. La strada che ha scelto è uno strumento che il visitatore usa sulla propria attività, che lo colpisce e che lo porta a scrivere.

Il pubblico principale sono le **piccole attività locali con un sito vecchio**: ristoranti, negozi, agriturismi. Spesso non sanno quanto il sito li penalizzi. Il freno a scrivere non è il prezzo: è non sapere cosa serve, e la fiducia. Lo strumento risponde a entrambe le cose. Mostra con dati verificabili cosa non va, e lo fa con una competenza che i concorrenti locali non hanno: privacy, cookie e sicurezza (Samuele è DPO).

Questo è il primo di due progetti. Il secondo, gli effetti grafici "wow" sul resto del sito, è fuori da questo documento.

## Cosa vede il visitatore

1. **Dove sta.**
   - Una pagina dedicata, `/analisi`, con una voce nel menu ("Analisi gratuita").
   - Un blocco corto in homepage dentro Servizi: "Il tuo sito ha già qualche anno? Scopri in 20 secondi cosa non va", con il campo per l'indirizzo. Il campo porta a `/analisi` con l'indirizzo già inserito, e l'analisi parte da sola.
2. **L'input.** Un campo per l'indirizzo del sito e il bottone "Analizza". L'indirizzo è accettato anche senza `https://`.
3. **L'attesa, 15–30 secondi.** È parte del wow: le fasi si accendono una alla volta (velocità, Google, sicurezza, privacy). Non è una barra finta: ogni fase si chiude quando il suo dato è davvero arrivato, se l'implementazione lo permette. Altrimenti le fasi avanzano e l'ultima si chiude solo all'arrivo del risultato.
4. **Il referto, tutto subito e gratis**, sulla pagina. Cinque aree, ciascuna con un semaforo (🟢 🟡 🔴), una frase semplice e "cosa rischi":
   - **Velocità su telefono:** dati PageSpeed, mobile.
   - **Uso da telefono:** pagina adattata allo schermo (viewport), testi e pulsanti utilizzabili.
   - **Google:** titolo, descrizione, pagina indicizzabile o no.
   - **Sicurezza:** HTTPS attivo, redirect da http a https, certificato valido, intestazioni di sicurezza di base.
   - **Privacy e cookie:** servizi esterni che tracciano (Google Analytics/Tag Manager, Meta Pixel, ecc.) caricati all'apertura, cioè prima di qualsiasi consenso; presenza di un banner cookie; presenza di un link alla privacy policy.
5. **In fondo al referto, due azioni:**
   - **"Ricevi il referto via email":** email più due caselle, entrambe non spuntate e separate:
     - obbligatoria per l'invio: consenso a ricevere il referto;
     - facoltativa: "Posso ricontattarti per proporti come sistemarlo".

     L'email contiene **solo** il link alla pagina permanente del referto e il riassunto dei semafori. Niente testo libero inserito dal visitatore, così che non possa essere usata per mandare messaggi a terzi.
   - **"Sistemiamolo insieme":** porta al modulo contatti della homepage con il messaggio precompilato ("Ho analizzato <url> con il vostro strumento…") e un campo nascosto con l'id dell'analisi.
6. **La pagina permanente** `/analisi/<id>` mostra lo stesso referto, con la data dell'analisi. Si può girare a un socio e stampare in PDF dal browser; serve un CSS di stampa curato. L'`id` non è indovinabile (casuale, almeno 16 caratteri). La pagina non è indicizzata (`noindex`) e non compare nella sitemap.
7. **Lingua:** italiano, più inglese come il resto del sito.

## Cosa riceve Samuele

- **Admin, nuova sezione "Analisi":** elenco con data, sito, esito per area, email (se lasciata) e link al referto. Sono evidenziate come contatti da richiamare **solo** le analisi con il consenso al ricontatto; quelle con solo l'invio del referto mostrano l'email, ma senza invito a ricontattare.
- **Notifica** (email e Telegram, come per i contatti) solo quando qualcuno chiede il referto via email con consenso al ricontatto, oppure clicca "Sistemiamolo" e invia il modulo. Non a ogni analisi.
- Il modulo contatti, quando arriva da un'analisi, mostra nell'admin il link all'analisi collegata.

## Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Più richieste di preventivo qualificate: arrivano con l'indirizzo del sito e con problemi concreti già noti.
- Effetto "wow" credibile: dati veri, spiegati in modo semplice.

**Non-obiettivi**
- Nessun prezzo o stima di costo nel referto.
- Non è un audit legale completo: niente verifica del testo della privacy policy, dei registri o delle basi giuridiche.
- Nessun click automatico sul banner per verificare il "Rifiuta" (servirebbe il browser sul server, scartato).
- Gli effetti grafici del resto del sito sono il progetto 2.

**Anti-obiettivi** (sarebbe un fallimento anche se funziona)
- **Falsi allarmi.** Un semaforo rosso sbagliato distrugge la fiducia, che è esattamente ciò che lo strumento deve costruire. Nel dubbio si usa 🟡 con "da verificare", mai 🔴.
- **Allarmismo legale.** Il "cosa rischi" descrive fatti ("Google Analytics parte prima che il visitatore dia il consenso; il Garante richiede il consenso preventivo per i cookie di analisi non anonimizzati") e non minaccia sanzioni con cifre. **Samuele rilegge e approva tutti i testi di "cosa rischi" prima del rilascio.**
- **Uno strumento usabile come arma:** scansioni a raffica, accesso alla rete interna del server, quota Google bruciata.
- **Un sito più lento:** la pagina `/analisi` e il blocco in homepage non devono abbassare i punteggi attuali (100 su PageSpeed).

## Approcci considerati

| | Come | Esito |
|---|---|---|
| **A. PageSpeed Insights API + lettura della pagina dal server** | Una chiamata PSI (mobile) per velocità, SEO, uso da telefono e richieste di rete all'apertura (i terzi caricati prima del consenso). Il server poi scarica HTML e intestazioni per HTTPS, redirect, certificato, banner, link privacy e header di sicurezza. | **Scelto.** Copre le 5 aree senza un browser sul VPS. |
| B. Browser headless sul VPS (Playwright) | Apre il sito, legge i cookie reali, prova "Rifiuta". | Scartato per ora: +~400 MB d'immagine, RAM, isolamento di un browser che apre URL di sconosciuti. Eventuale fase futura solo per la verifica del consenso. |
| C. Solo lettura HTML | Niente PSI. | Scartato: niente velocità reale, non vede i tracciatori iniettati dal JS. Wow debole. |

## Vincoli

- **Stack esistente:** Astro 7 SSR (adapter node), Postgres con migrazioni numerate in `migrations/`, email via `src/lib/mail.ts` (nodemailer), Telegram via `src/lib/telegram.ts`, limite di frequenza via `rateLimit(nome, max, secondi, ip)` (usato in `src/pages/api/contact.ts`), anti-spam via `src/lib/spam.ts`, admin in `src/pages/admin`. Si riusano questi, nessuna nuova dipendenza se non strettamente necessaria.
- **Chiave PageSpeed:** l'API senza chiave ha una quota condivisa già esaurita (verificato il 2026-12-21). Serve una chiave Google Cloud (gratuita, 25.000 richieste al giorno), creata da Samuele e passata come variabile d'ambiente `PAGESPEED_API_KEY` nel deploy. Senza chiave lo strumento deve dirlo in modo onesto ("analisi della velocità non disponibile al momento") e mostrare comunque le altre aree.
- **Sicurezza del fetch (SSRF)**, requisiti minimi:
  - solo `http`/`https`, solo le porte 80 e 443;
  - risoluzione DNS e rifiuto di indirizzi privati, loopback, link-local, CGNAT e metadata (IPv4 e IPv6), ripetuti a ogni redirect;
  - al massimo 3 redirect, timeout totale 10 s, corpo al massimo 2 MB;
  - nessun cookie o credenziale inviato;
  - User-Agent generico che identifica lo strumento, senza dati personali.
- **Limiti d'uso:**
  - per IP: 5 analisi all'ora;
  - tetto globale giornaliero per proteggere la quota PSI: 500;
  - stesso URL analizzato nelle ultime 24 ore: si riusa il risultato esistente, senza nuova chiamata PSI;
  - richiesta email: 3 all'ora per IP, più il controllo anti-spam esistente.
- **Privacy (GDPR):**
  - l'email si salva solo con consenso esplicito;
  - l'IP non si salva in chiaro; per i limiti basta quello che fa già `rateLimit`;
  - l'informativa `/privacy` va aggiornata: nuova finalità "invio del referto", dati trattati (indirizzo del sito analizzato ed email), conservazione, e Google come fornitore dell'analisi PSI (all'API arriva solo l'URL analizzato).
  - **Base giuridica** (decisa): l'invio del referto si basa sulla richiesta del visitatore (consenso all'invio); il ricontatto commerciale su un consenso separato e facoltativo. L'informativa va aggiornata con entrambe le finalità.
  - **Conservazione** (decisa). Oggi non esiste una regola da copiare: `/privacy` §4 dice che i messaggi restano "finché servono" e nessun processo cancella i contatti. Regole nuove:
    - analisi senza email: 90 giorni;
    - analisi con email ma senza consenso al ricontatto: 90 giorni;
    - analisi con consenso al ricontatto: 24 mesi.

    La cancellazione la fa il sito da solo una volta al giorno, con lo stesso meccanismo periodico di `src/lib/promemoria.ts`. Un contatto del modulo collegato a un'analisi cancellata **resta**; il link mostra "referto scaduto". Una volta cancellata l'analisi, anche `/analisi/<id>` risponde "referto scaduto".
- **i18n:** `public/js/i18n.js` traduce i nodi di testo leggendoli una volta all'avvio. Il referto generato lato client va quindi prodotto già nella lingua attiva, oppure ritradotto al cambio lingua. Le stringhe del referto vanno nel dizionario EN.
- **CI:** i controlli in `.github/workflows/ci.yml` vanno estesi. Minimo: la pagina `/analisi` risponde e contiene il form; la funzione di validazione degli URL rifiuta i casi SSRF (test eseguibile con node, senza rete).

## Decisioni già prese con Samuele

- Approccio A (PSI + lettura pagina).
- Email: due consensi separati (invio del referto obbligatorio, ricontatto facoltativo); l'email contiene solo link e riassunto.
- Conservazione: 90 giorni senza consenso al ricontatto, 24 mesi con; pulizia automatica giornaliera; i contatti collegati restano con "referto scaduto".
- Semaforo privacy:
  - 🔴 solo con prove chiare: Meta Pixel caricato all'apertura; invii a Google Analytics senza i parametri di Consent Mode (`gcs`/`gcd`); tracciatori attivi senza alcun banner rilevato.
  - 🟡 "da verificare" per ogni altro caso di tracciatore caricato prima del consenso, incluso GA/GTM con Consent Mode v2.
  - 🟢 nessun tracciatore noto all'apertura, più banner e link alla privacy presenti.
- Referto completo subito sulla pagina, gratis.
- Email con il riassunto e il link alla pagina permanente; nessun PDF generato.
- Pubblico principale: attività locali con sito vecchio. Nessun prezzo nel referto.

## Scelte mie (correggibili)

- Pagina `/analisi` più il blocco in homepage dentro Servizi, più la voce di menu.
- Notifica solo su richiesta email con ricontatto, o sul modulo contatti inviato. Non su ogni analisi.
- Soglie della velocità: 🟢 punteggio PSI ≥ 90, 🟡 50–89, 🔴 < 50 (le fasce di Google).
- Anti-spam: per i messaggi del modulo contatti che arrivano da un'analisi (id di analisi valido nel campo nascosto), l'URL del sito analizzato non conta fra i link sospetti di `src/lib/spam.ts` (oggi vale 1 punto, la soglia è 3). Gli altri link continuano a contare.

## Lasciato al costruttore

- Schema esatto della tabella, ad esempio `site_analyses`: id pubblico, url normalizzato, esiti JSON, email, timestamp del consenso, invio.
- Quali audit di Lighthouse alimentano ciascun semaforo, purché le regole siano documentate nel codice e siano conservative (vedi anti-obiettivi).
- Elenco iniziale dei domini di tracciamento riconosciuti e regola di rilevamento del banner cookie, anche euristica, ma che nel dubbio dia 🟡.
- Esecuzione sincrona (una POST che risponde col referto) o in due tempi (crea e poi interroga): basta che l'utente veda l'avanzamento e che una richiesta lenta non blocchi il server.
- Disegno visivo del referto nello stile attuale del sito (pannelli, semafori, tipografia), più il CSS di stampa.
